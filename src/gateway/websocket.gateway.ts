import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { Server, WebSocket } from 'ws';
import { forwardRef, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SourceNotFoundException } from '../common/exceptions/source-not-found.exception';
import { v4 as uuidv4 } from 'uuid';
import {
  BAD_REQUEST_EXCEPTION,
  DESC_ALREADY_EXIST,
  DESC_MISSING_TARGET,
  DESC_MISSING_TYPE,
  DESC_TARGET_NOT_FOUND,
  ERROR,
  ERROR_CODE_ALREADY_EXIST,
  ERROR_CODE_MISSING_TARGET,
  ERROR_CODE_MISSING_TYPE,
  ERROR_CODE_TARGET_NOT_FOUND,
  MISSING_SOURCE,
  MSG_ALREADY_EXIST,
  MSG_MISSING_TARGET,
  MSG_MISSING_TYPE,
  MSG_TARGET_NOT_FOUND,
  NOT_FOUND_EXCEPTION,
} from '../common/constants/exception.constants';
import {
  CAMERA_PEER_TYPE,
  MESSAGE,
  PING,
  PONG,
  REGISTER_CLIENT,
  SIGNALING_SERVER,
  VIDEO_ANSWER_MSG,
  VIDEO_REQUEST_MSG,
} from '../common/constants/common.constants';
import { CammediatorConnector } from 'src/cammediator-connector/cammediator-connector.service';
import { KpiLogMetadata } from 'src/common/logger/custom.logger.kpi.logmetada';
import { ElogID } from 'src/common/logger/custom.logger.constants';
import { SignalingStats } from 'src/common/models/signaling.stats';

// ============================================================================
// INTERFACES
// ============================================================================

/**
 * État SFU pour une caméra donnée.
 *
 * sfuId          : client qui joue le rôle SFU
 * viewers        : viewers actuellement servis
 * pendingViewers : viewers arrivés pendant isActive=false → redirigés à sfu-accept
 * isActive       : false = init ou failover en cours
 * infos          : paramètres flux (pour failover)
 * target         : ID caméra d'origine
 */
interface SfuInfo {
  sfuId: string;
  viewers: string[];
  pendingViewers: { source: string; infos: string }[];
  isActive: boolean;
  infos: string;
  target: string;
}

// ============================================================================
// GATEWAY
// ============================================================================

@WebSocketGateway(6503, { transports: ['websocket'] })
export class WebsocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  public connectedWebsockets = new Map<string, WebSocket>();
  private readonly logger = new Logger(WebsocketGateway.name);
  private signalingStats = new SignalingStats();
  private serverId = '';

  // Un SFU par caméra — clé = cameraId (ex. "S5")
  private activeSfuByCamera = new Map<string, SfuInfo>();

  constructor(
    @Inject(forwardRef(() => CammediatorConnector))
    private readonly cammediatorConnector: CammediatorConnector,
  ) {
    const uuid = uuidv4();
    this.serverId = 'server-' + uuid.substring(0, uuid.indexOf('-'));
    this.logger.log(
      new KpiLogMetadata(
        `Server ID <${this.serverId}>`,
        ElogID.WS_GW_SERVER_ID,
      ),
    );
  }

  // ============================================================================
  // LIFECYCLE
  // ============================================================================

  afterInit(_server: Server) {
    console.log('=== GATEWAY V2 SFU STARTED ===');
    this.logger.log(
      new KpiLogMetadata(
        'Websocket server initialized',
        ElogID.WS_GW_SERVER_INIT,
      ),
    );
  }

  handleConnection(@ConnectedSocket() client: WebSocket) {
    console.log('=== CLIENT CONNECTED ===');
    this.logger.log(
      new KpiLogMetadata(
        'Websocket client connected',
        ElogID.WS_GW_CLIENT_CONNECTED,
      ),
    );
    client.isRegistered = false;
    setTimeout(() => {
      if (client && !client.isRegistered) {
        this.logger.warn(
          new KpiLogMetadata(
            'Closing unauthorized client',
            ElogID.WS_GW_CLIENT_CLOSED,
          ),
        );
        client.close();
      }
    }, 3000);
  }

  // ============================================================================
  // REGISTER
  // ============================================================================

  @SubscribeMessage(REGISTER_CLIENT)
  onRegisterClient(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() data: { peerType: string; id: string; date: number },
  ) {
    console.log(`=== REGISTER CLIENT: ${data.id} ===`);
    this.logger.log(
      new KpiLogMetadata(
        `Registering client '${data.id}'`,
        ElogID.WS_GW_CLIENT_REGISTRED,
      ),
    );

    client.isAlive = true;
    client.isRegistered = true;

    if (this.isClientNameExist(data.id)) {
      if (data.peerType === CAMERA_PEER_TYPE) {
        this.logger.warn(
          new KpiLogMetadata(
            `Camera '${data.id}' reconnecting`,
            ElogID.WS_GW_CLIENT_EXIST_RESTART,
          ),
        );
        this.connectedWebsockets.get(data.id)?.close();
        this.connectedWebsockets.delete(data.id);
        this.addStatClientDisconnected(data.id);
      } else {
        this.logger.warn(
          new KpiLogMetadata(
            `Client '${data.id}' already exists`,
            ElogID.WS_GW_CLIENT_EXIST_CLOSE,
          ),
        );
        this.sendErrorMessage(
          client,
          BAD_REQUEST_EXCEPTION,
          ERROR_CODE_ALREADY_EXIST,
          MSG_ALREADY_EXIST,
          DESC_ALREADY_EXIST,
        );
        client.close();
        return;
      }
    }

    // Stocker l'ID directement sur le socket pour handleDisconnect
    (client as any).clientId = data.id;
    this.connectedWebsockets.set(data.id, client);
    client.send(JSON.stringify({ event: PING }));
    this.addStatClientConnected(data.peerType);

    // AFFICHAGE: Nouveau client connecté
    this.displaySfuAndViewers();
  }

  // ============================================================================
  // MESSAGE ROUTER
  // ============================================================================

  @SubscribeMessage(MESSAGE)
  onResponse(
    @MessageBody()
    data: {
      source: string;
      target: string;
      type: string;
      headers?: string;
      infos?: string;
    },
  ) {
    delete data.headers;
    this.setStreamingStatus(data.source, data.type, data.target);

    // ── Contrôle SFU ─────────────────────────────────────────────────────────
    switch (data.type) {
      case 'sfu-accept':
        this.handleSfuAccept(data.source);
        return;
      case 'backup-sfu-accept':
        this.handleBackupSfuAccept(data.source);
        return;
      case 'sfu-failed':
        this.handleSfuFailedPromotion(data.source);
        return;
    }

    // ── Video-request ─────────────────────────────────────────────────────────
    if (data.type === VIDEO_REQUEST_MSG) {
      const sfuInfo = this.activeSfuByCamera.get(data.target);

      // Si un SFU existe déjà et que ce n'est pas le SFU lui-même qui demande
      // → router directement sans contacter la caméra (évite d'interrompre la session)
      if (sfuInfo && sfuInfo.sfuId !== data.source) {
        console.log(
          `=== video-request intercepté — SFU existe pour ${data.target} ===`,
        );
        this.routeVideoRequest(
          data as {
            source: string;
            target: string;
            type: string;
            infos?: string;
          },
        );
        return;
      }

      // Pas de SFU ou c'est le SFU lui-même → vérifier que la caméra est connectée
      const self = this;
      this.cammediatorConnector.isCameraConnected(
        data.target,
        (isConnected) => {
          if (!isConnected) {
            self.logger.error(
              new KpiLogMetadata(
                `Target <${data.target}> not found`,
                ElogID.WS_GW_TARGET_NOT_FOUND,
              ),
            );
            self.sendErrorMessage(
              self.connectedWebsockets.get(data.source),
              NOT_FOUND_EXCEPTION,
              ERROR_CODE_TARGET_NOT_FOUND,
              MSG_TARGET_NOT_FOUND,
              DESC_TARGET_NOT_FOUND,
            );
          } else {
            self.routeVideoRequest(
              data as {
                source: string;
                target: string;
                type: string;
                infos?: string;
              },
            );
          }
        },
      );
      return;
    }

    // ── Relayage simple ───────────────────────────────────────────────────────
    this.sendToClient(data);
  }

  // ============================================================================
  // ÉTAPES 1-6 : Routage video-request
  // ============================================================================

  private routeVideoRequest(data: {
    source: string;
    target: string;
    type: string;
    infos?: string;
  }): void {
    const sfuInfo = this.activeSfuByCamera.get(data.target);
    console.log(
      `=== routeVideoRequest: source=${data.source} target=${data.target} sfu=${
        sfuInfo
          ? `${sfuInfo.sfuId}(${sfuInfo.isActive ? 'active' : 'pending'})`
          : 'none'
      } ===`,
    );

    // ── Cas 1 : SFU actif → rediriger le viewer + notifier le SFU ────────────
    if (sfuInfo && sfuInfo.isActive && sfuInfo.sfuId !== data.source) {
      console.log(
        `=== CAS 1: SFU actif — redirect ${data.source} → ${sfuInfo.sfuId} ===`,
      );
      this.logger.log(
        new KpiLogMetadata(
          `SFU active — redirecting ${data.source} to ${sfuInfo.sfuId}`,
          ElogID.WS_GW_SFU_REDIRECT,
        ),
      );

      if (!sfuInfo.viewers.includes(data.source))
        sfuInfo.viewers.push(data.source);

      // Dire au viewer de se connecter au SFU
      this.sendMessageToClient(data.source, {
        event: MESSAGE,
        data: {
          type: 'redirect-to-sfu',
          source: SIGNALING_SERVER,
          sfuId: sfuInfo.sfuId,
          infos: data.infos || sfuInfo.infos,
        },
      });

      //  Notifier le SFU qu'un nouveau viewer (2ème, 3ème, nième) arrive
      this.sendMessageToClient(sfuInfo.sfuId, {
        event: MESSAGE,
        data: {
          type: 'new-viewer',
          source: SIGNALING_SERVER,
          viewerId: data.source,
          infos: data.infos || sfuInfo.infos,
        },
      });

      // AFFICHAGE: Nouveau viewer ajouté
      this.displaySfuAndViewers();
      return;
    }

    // ── Cas 2 : SFU en init → file d'attente (NE PAS contacter la caméra) ─────
    if (sfuInfo && !sfuInfo.isActive && sfuInfo.sfuId !== data.source) {
      console.log(`=== CAS 2: SFU pending — queuing ${data.source} ===`);
      this.logger.log(
        new KpiLogMetadata(
          `SFU pending — queuing viewer ${data.source}`,
          ElogID.WS_GW_SFU_REDIRECT,
        ),
      );

      if (!sfuInfo.pendingViewers.find((v) => v.source === data.source)) {
        sfuInfo.pendingViewers.push({
          source: data.source,
          infos: data.infos || sfuInfo.infos,
        });
      }
      // Informer le viewer de patienter
      this.sendMessageToClient(data.source, {
        event: MESSAGE,
        data: {
          type: 'wake-up',
          source: SIGNALING_SERVER,
          message: "Relais en cours d'initialisation, connexion imminente...",
        },
      });

      // AFFICHAGE: Viewer en attente
      this.displaySfuAndViewers();
      return;
    }

    // ── Cas 3 : Aucun SFU → P2P direct + désignation SFU ─────────────────────
    if (!sfuInfo) {
      console.log(
        `=== CAS 3: Aucun SFU — P2P direct + désignation ${data.source} comme SFU ===`,
      );
      this.logger.log(
        new KpiLogMetadata(
          `No SFU for camera ${data.target} — P2P direct, designating ${data.source} as SFU`,
          ElogID.WS_GW_DIRECT_REQUEST,
        ),
      );

      this.sendToClient(data);

      this.activeSfuByCamera.set(data.target, {
        sfuId: data.source,
        viewers: [],
        pendingViewers: [],
        isActive: false, // activé après sfu-accept
        infos: data.infos || '',
        target: data.target,
      });

      this.sendMessageToClient(data.source, {
        event: MESSAGE,
        data: {
          type: 'become-sfu',
          source: SIGNALING_SERVER,
          cameraTarget: data.target,
        },
      });

      // AFFICHAGE: Nouveau SFU désigné
      this.displaySfuAndViewers();
      return;
    }

    // ── Cas 4 : C'est le SFU lui-même qui redemande (switch-cam / reconnexion) ─
    console.log(`=== CAS 4: SFU lui-même — forward caméra ===`);
    this.sendToClient(data);
  }

  // ============================================================================
  // ÉTAPE 7 : Client confirme son rôle SFU
  // ============================================================================

  private handleSfuAccept(sfuId: string): void {
    console.log(`=== sfu-accept reçu de ${sfuId} ===`);
    this.logger.log(
      new KpiLogMetadata(
        `Client ${sfuId} accepted SFU role`,
        ElogID.WS_GW_SFU_ACCEPT,
      ),
    );

    for (const [cameraTarget, info] of this.activeSfuByCamera) {
      if (info.sfuId !== sfuId) continue;

      info.isActive = true;
      console.log(
        `=== SFU ${sfuId} actif pour cam=${cameraTarget} — flush ${info.pendingViewers.length} viewer(s) en attente ===`,
      );
      this.logger.log(
        new KpiLogMetadata(
          `SFU ${sfuId} active for ${cameraTarget} — flushing ${info.pendingViewers.length} pending viewer(s)`,
          ElogID.WS_GW_SFU_ACCEPT,
        ),
      );

      // Rediriger les viewers en attente + notifier le SFU pour chacun
      for (const pending of info.pendingViewers) {
        if (!info.viewers.includes(pending.source))
          info.viewers.push(pending.source);

        // Dire au viewer de se connecter au SFU
        this.sendMessageToClient(pending.source, {
          event: MESSAGE,
          data: {
            type: 'redirect-to-sfu',
            source: SIGNALING_SERVER,
            sfuId,
            infos: pending.infos,
          },
        });

        //  Notifier le SFU qu'un viewer en attente arrive
        this.sendMessageToClient(sfuId, {
          event: MESSAGE,
          data: {
            type: 'new-viewer',
            source: SIGNALING_SERVER,
            viewerId: pending.source,
            infos: pending.infos,
          },
        });
      }
      info.pendingViewers = [];
      this.printStats();

      // AFFICHAGE: SFU activé et viewers redirigés
      this.displaySfuAndViewers();
      return;
    }

    this.logger.warn(
      new KpiLogMetadata(
        `sfu-accept from unknown client ${sfuId}`,
        ElogID.WS_GW_SFU_ACCEPT,
      ),
    );
  }

  // ============================================================================
  // ÉTAPES 10-11 : Détection panne + failover
  // ============================================================================

  private triggerSfuFailover(failedSfuId: string): void {
    for (const [cameraTarget, info] of this.activeSfuByCamera) {
      if (info.sfuId !== failedSfuId) continue;

      console.log(
        `=== FAILOVER: SFU ${failedSfuId} hors ligne pour cam=${cameraTarget} ===`,
      );
      this.logger.warn(
        new KpiLogMetadata(
          `SFU ${failedSfuId} failed for camera ${cameraTarget}`,
          ElogID.WS_GW_SFU_FAILED,
        ),
      );

      info.isActive = false;

      // Fusionner viewers actifs + viewers en attente
      const allViewers = [
        ...info.viewers,
        ...info.pendingViewers.map((p) => p.source),
      ].filter((v, i, arr) => arr.indexOf(v) === i);

      if (allViewers.length === 0) {
        this.activeSfuByCamera.delete(cameraTarget);
        this.logger.log(
          new KpiLogMetadata(
            `No viewers left for ${cameraTarget} — SFU removed`,
            ElogID.WS_GW_SFU_FAILED,
          ),
        );
        this.displaySfuAndViewers();
        continue;
      }

      const newSfuId = allViewers[0];
      const remainingViewers = allViewers.slice(1);

      console.log(`=== FAILOVER: promotion de ${newSfuId} en backup SFU ===`);
      this.logger.log(
        new KpiLogMetadata(
          `Promoting ${newSfuId} to backup SFU for ${cameraTarget}`,
          ElogID.WS_GW_SFU_PROMOTE,
        ),
      );

      info.sfuId = newSfuId;
      info.viewers = remainingViewers;
      info.pendingViewers = [];

      this.sendMessageToClient(newSfuId, {
        event: MESSAGE,
        data: {
          type: 'become-backup-sfu',
          source: SIGNALING_SERVER,
          failedSfuId,
          cameraTarget,
          infos: info.infos,
        },
      });

      // AFFICHAGE: Failover - nouveau SFU promu
      this.displaySfuAndViewers();
    }
  }

  private handleSfuFailedPromotion(refusedId: string): void {
    for (const [cameraTarget, info] of this.activeSfuByCamera) {
      if (info.sfuId !== refusedId) continue;

      this.logger.warn(
        new KpiLogMetadata(
          `Client ${refusedId} refused backup SFU — trying next`,
          ElogID.WS_GW_SFU_FAILED,
        ),
      );

      if (info.viewers.length === 0) {
        this.activeSfuByCamera.delete(cameraTarget);
        this.displaySfuAndViewers();
        return;
      }

      const nextSfu = info.viewers[0];
      info.sfuId = nextSfu;
      info.viewers = info.viewers.slice(1);

      this.sendMessageToClient(nextSfu, {
        event: MESSAGE,
        data: {
          type: 'become-backup-sfu',
          source: SIGNALING_SERVER,
          failedSfuId: refusedId,
          cameraTarget,
          infos: info.infos,
        },
      });

      // AFFICHAGE: Refus - essai avec le suivant
      this.displaySfuAndViewers();
      return;
    }
  }

  // ============================================================================
  // ÉTAPE 12 : Backup SFU accepte + redirection viewers
  // ============================================================================

  private handleBackupSfuAccept(backupSfuId: string): void {
    console.log(`=== backup-sfu-accept de ${backupSfuId} ===`);
    this.logger.log(
      new KpiLogMetadata(
        `Client ${backupSfuId} accepted backup SFU role`,
        ElogID.WS_GW_BACKUP_SFU_ACCEPT,
      ),
    );

    for (const [cameraTarget, info] of this.activeSfuByCamera) {
      if (info.sfuId !== backupSfuId) continue;

      info.isActive = true;
      console.log(
        `=== FAILOVER: backup SFU ${backupSfuId} actif — redirection ${info.viewers.length} viewer(s) ===`,
      );
      this.logger.log(
        new KpiLogMetadata(
          `Backup SFU ${backupSfuId} active for ${cameraTarget} — redirecting ${info.viewers.length} viewer(s)`,
          ElogID.WS_GW_BACKUP_SFU_ACCEPT,
        ),
      );

      for (const viewerId of info.viewers) {
        // Dire au viewer de se reconnecter au backup SFU
        this.sendMessageToClient(viewerId, {
          event: MESSAGE,
          data: {
            type: 'redirect-to-sfu',
            source: SIGNALING_SERVER,
            sfuId: backupSfuId,
            infos: info.infos,
          },
        });

        //  Notifier le backup SFU pour chaque viewer à servir
        this.sendMessageToClient(backupSfuId, {
          event: MESSAGE,
          data: {
            type: 'new-viewer',
            source: SIGNALING_SERVER,
            viewerId,
            infos: info.infos,
          },
        });
      }
      this.printStats();

      // AFFICHAGE: Backup SFU activé
      this.displaySfuAndViewers();
      return;
    }
  }

  // ============================================================================
  // AFFICHAGE SFU ET VIEWERS (NOUVELLE MÉTHODE)
  // ============================================================================

  private displaySfuAndViewers(): void {
    console.log('\n' + '='.repeat(80));
    console.log(' ÉTAT DES SFU ET VIEWERS');
    console.log('='.repeat(80));

    if (this.activeSfuByCamera.size === 0) {
      console.log(' Aucun SFU actif pour le moment\n');
      return;
    }

    for (const [cameraId, sfuInfo] of this.activeSfuByCamera.entries()) {
      console.log(`\n Caméra: ${cameraId}`);
      console.log(
        `   └─   SFU: ${sfuInfo.sfuId} (${
          sfuInfo.isActive ? ' ACTIF' : ' EN ATTENTE'
        })`,
      );

      if (sfuInfo.viewers.length > 0) {
        console.log(`      └─ VIEWERS (${sfuInfo.viewers.length}):`);
        sfuInfo.viewers.forEach((viewer, index) => {
          console.log(`         ${index + 1}. ${viewer}`);
        });
      } else {
        console.log(`      └─  Aucun viewer connecté`);
      }

      if (sfuInfo.pendingViewers.length > 0) {
        console.log(
          `      └─  VIEWERS EN ATTENTE (${sfuInfo.pendingViewers.length}):`,
        );
        sfuInfo.pendingViewers.forEach((pending, index) => {
          console.log(`         ${index + 1}. ${pending.source}`);
        });
      }
    }

    console.log('\n' + '='.repeat(80) + '\n');
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  private sendMessageToClient(clientId: string, message: any): void {
    const client = this.connectedWebsockets.get(clientId);
    if (!client || client.readyState !== WebSocket.OPEN) return;
    try {
      client.send(JSON.stringify(message));
    } catch (err) {
      this.logger.error(
        new KpiLogMetadata(
          `Failed to send to ${clientId}: ${err.message}`,
          ElogID.WS_GW_MSG_NOT_SENT,
        ),
      );
    }
  }

  private checkAndTriggerSfuFailover(clientId: string): void {
    console.log(`=== checkAndTriggerSfuFailover for: ${clientId} ===`);
    for (const [cam, info] of this.activeSfuByCamera.entries()) {
      console.log(
        `=== Checking cam=${cam} sfuId=${info.sfuId} match=${
          info.sfuId === clientId
        } ===`,
      );
      if (info.sfuId === clientId) {
        console.log(`=== MATCH — triggering failover ===`);
        this.triggerSfuFailover(clientId);
        return;
      }
    }
    // Nettoyer la présence dans les listes viewers
    for (const info of this.activeSfuByCamera.values()) {
      info.viewers = info.viewers.filter((v) => v !== clientId);
      info.pendingViewers = info.pendingViewers.filter(
        (p) => p.source !== clientId,
      );
    }
  }

  // ============================================================================
  // PING / PONG
  // ============================================================================

  @SubscribeMessage(PONG)
  onPong(@ConnectedSocket() _client: WebSocket, @MessageBody() data: any) {
    const ws = this.connectedWebsockets.get(data.name);
    if (ws) ws.isAlive = true;
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  handlePing() {
    this.connectedWebsockets.forEach((client: WebSocket, id: string) => {
      if (!client) return;
      if (!client.isAlive) {
        this.logger.log(
          new KpiLogMetadata(
            `Closing inaccessible client '${id}'`,
            ElogID.WS_GW_CLOSE_CLIENT_INAC,
          ),
        );
        this.checkAndTriggerSfuFailover(id);
        this.connectedWebsockets.delete(id);
        client.close();
        this.addStatClientDisconnected(id);
        this.displaySfuAndViewers();
        return;
      }
      client.isAlive = false;
      try {
        client.send(JSON.stringify({ event: PING }));
      } catch (_) {}
    });
  }

  handleDisconnect(client: WebSocket) {
    const clientId = (client as any).clientId as string | undefined;
    console.log(`=== HANDLE DISCONNECT: clientId=${clientId} ===`);
    this.activeSfuByCamera.forEach((info, cam) => {
      console.log(
        `=== SFU entry: cam=${cam} sfuId=${info.sfuId} isActive=${
          info.isActive
        } viewers=${JSON.stringify(info.viewers)} ===`,
      );
    });

    this.logger.log(
      new KpiLogMetadata(
        'Websocket client disconnected',
        ElogID.WS_GW_CLIENT_DISCONN,
      ),
    );

    if (clientId) {
      this.connectedWebsockets.delete(clientId);
      this.checkAndTriggerSfuFailover(clientId);
      this.addStatClientDisconnected(clientId);
      this.displaySfuAndViewers();
    } else {
      console.log('=== No clientId on socket — scanning closed sockets ===');
      this.connectedWebsockets.forEach((ws: WebSocket, id: string) => {
        if (
          ws.readyState === WebSocket.CLOSED ||
          ws.readyState === WebSocket.CLOSING
        ) {
          console.log(`=== Detected closed client: ${id} ===`);
          this.checkAndTriggerSfuFailover(id);
          this.connectedWebsockets.delete(id);
          this.addStatClientDisconnected(id);
          this.displaySfuAndViewers();
        }
      });
    }
  }

  // ============================================================================
  // STATS
  // ============================================================================

  addStatClientConnected(peerType: string) {
    peerType === CAMERA_PEER_TYPE
      ? this.signalingStats.incrementCameraConnectedCount()
      : this.signalingStats.incrementMobileConnected();
    this.printStats();
  }

  addStatClientDisconnected(id: string) {
    import('../common/constants/common.constants').then(
      ({ REGEX_CAMERA_ID }) => {
        id.match(REGEX_CAMERA_ID)
          ? this.signalingStats.decrementCameraConnectedCount()
          : this.signalingStats.decrementMobileConnected();
        this.printStats();
      },
    );
  }

  printStats() {
    const sfuSummary = [...this.activeSfuByCamera.entries()]
      .map(
        ([cam, info]) =>
          `cam=${cam} sfu=${info.sfuId}(${
            info.isActive ? 'active' : 'pending'
          }) ` +
          `viewers=${info.viewers.length} pending=${info.pendingViewers.length}`,
      )
      .join(' | ');

    const kpi = new KpiLogMetadata(
      `Stats: connected=${this.signalingStats.getTotalClientConnectedCount()}` +
        ` mobile=${this.signalingStats.getMobileConnectedCount()}` +
        ` camera=${this.signalingStats.getCameraConnectedCount()}` +
        (sfuSummary ? ` | SFU: ${sfuSummary}` : ''),
      ElogID.SIG_STATS,
    );
    kpi.setCameraConnectedCount(this.signalingStats.getCameraConnectedCount());
    kpi.setClientConnectedCount(
      this.signalingStats.getTotalClientConnectedCount(),
    );
    kpi.setMobileConnectedCount(this.signalingStats.getMobileConnectedCount());
    this.logger.log(kpi);
  }

  // ============================================================================
  // ROUTING PRIMITIF
  // ============================================================================

  private setStreamingStatus(source: string, type: string, target: string) {
    if (type === VIDEO_ANSWER_MSG) {
      this.logger.log(
        new KpiLogMetadata(
          `Streaming OK with camera: <${target}>`,
          ElogID.SIG_STATS_STREAM_OK,
        ),
      );
    } else if (type !== VIDEO_REQUEST_MSG) {
      this.logger.log(
        new KpiLogMetadata(
          `Message type '${type}' from '${source}'`,
          ElogID.WS_GW_SERVER_MSG_RECV,
        ),
      );
    }
  }

  private sendToClient(data: any) {
    if (!data.source) {
      this.logger.error(
        new KpiLogMetadata(
          'Message without Source',
          ElogID.WS_GW_SOURCE_NOT_FOUND,
        ),
      );
      throw new SourceNotFoundException(NOT_FOUND_EXCEPTION, MISSING_SOURCE);
    }
    if (!data.target) {
      this.logger.error(
        new KpiLogMetadata(
          `Missing Target from <${data.source}>`,
          ElogID.WS_GW_TARGET_MISSING,
        ),
      );
      this.sendErrorMessage(
        this.connectedWebsockets.get(data.source),
        BAD_REQUEST_EXCEPTION,
        ERROR_CODE_MISSING_TARGET,
        MSG_MISSING_TARGET,
        DESC_MISSING_TARGET,
      );
      return;
    }
    if (!data.type) {
      this.logger.error(
        new KpiLogMetadata(
          `Missing Type from <${data.source}>`,
          ElogID.WS_GW_TYPE_MISSING,
        ),
      );
      this.sendErrorMessage(
        this.connectedWebsockets.get(data.source),
        BAD_REQUEST_EXCEPTION,
        ERROR_CODE_MISSING_TYPE,
        MSG_MISSING_TYPE,
        DESC_MISSING_TYPE,
      );
      return;
    }
    this.sendRequestToClient(
      data.source,
      data.target,
      { event: MESSAGE, data },
      this.connectedWebsockets,
    );
  }

  isClientNameExist(id: string): boolean {
    return this.connectedWebsockets.has(id);
  }

  sendRequestToClient(
    _source: string,
    target: string,
    message: any,
    websockets: Map<string, WebSocket>,
  ) {
    if (!websockets.has(target)) return;
    try {
      websockets.get(target)!.send(JSON.stringify(message));
    } catch (err) {
      this.logger.error(
        new KpiLogMetadata(
          `Message not sent to <${target}>: ${err.message}`,
          ElogID.WS_GW_MSG_NOT_SENT,
        ),
      );
    }
  }

  sendErrorMessage(
    client: WebSocket,
    statusCode: number,
    errorCode: number,
    message: string,
    description: string,
  ) {
    try {
      client?.send(
        JSON.stringify({
          event: MESSAGE,
          data: {
            type: ERROR,
            source: SIGNALING_SERVER,
            statusCode,
            errorCode,
            message,
            description,
          },
        }),
      );
    } catch (err) {
      this.logger.error(
        new KpiLogMetadata(
          `Error message not sent: ${err.message}`,
          ElogID.WS_GW_ERROR_MSG_NOT_SENT,
        ),
      );
    }
  }

  public closeClientConnexion(clientId: string) {
    if (!this.connectedWebsockets.has(clientId)) return;
    this.logger.warn(
      new KpiLogMetadata(
        'Closing client on disconnect event',
        ElogID.WS_GW_EVENT_INFO_CLOSE_PEER,
      ),
    );
    this.connectedWebsockets.get(clientId)?.close();
    this.connectedWebsockets.delete(clientId);
    this.addStatClientDisconnected(clientId);
    this.displaySfuAndViewers();
  }

  public getServerId(): string {
    return this.serverId;
  }
}
