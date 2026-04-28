/**
 * Request header
 */
export const REGISTER_CLIENT = 'register-client';
export const MESSAGE = 'message';
export const MESSAGE_CHANNEL = 'message-channel';
export const PING = 'ping';
export const PONG = 'pong';
export const SIGNALING_SERVER = 'signaling-server';
export const BEARER = 'Bearer';

/**
 * Peer Type
 */
export const CAMERA_PEER_TYPE = 'camera';
export const MOBILE_PEER_TYPE = 'mobile';

/**
 * Regex camera ID
 */
export const REGEX_CAMERA_ID = /Sercomm-[A-Z0-9]{12}$/g;

/**
 * redis channels
 */
export const CHANNEL_PREFIX = 'sigchannel';
export const CHANNEL_INFO = 'sig-channel-info';

/**
 * Internal message info type
 */
export const INT_MSG_TYPE_DISCONNET = 'disconnect';

/**
 * info type
 */
export const CONNECT = 'connect';
export const DISCONNECT = 'disconnect';

/**
 * uri constant
 */

export const VIDEO_REQUEST_MSG = 'video-request';
export const VIDEO_ANSWER_MSG = 'video-answer';

// ============================================================================
// NOUVEAUX TYPES DE MESSAGES POUR SFU ET FAILOVER
// ============================================================================

/**
 * Types de messages pour la gestion SFU (Selective Forwarding Unit)
 */
export const SFU_UPGRADE = 'upgrade-to-sfu'; // Signaling -> Client: demande de devenir SFU
export const SFU_ACCEPT = 'sfu-accept'; // Client -> Signaling: accepte de devenir SFU
export const BECOME_BACKUP_SFU = 'become-backup-sfu'; // Signaling -> Client: demande de devenir SFU de secours
export const BACKUP_SFU_ACCEPT = 'backup-sfu-accept'; // Client -> Signaling: accepte de devenir SFU de secours
export const SFU_FAILED = 'sfu-failed'; // Client -> Signaling: notification de panne du SFU
export const REDIRECT_VIEWER = 'redirect-viewer'; // Signaling -> Client: rediriger un viewer vers ce client
export const SWITCH_TO_SFU = 'switch-to-sfu'; // Signaling -> Client2: demande de switch vers le SFU (client1)

/**
 * Types de messages pour l'ICE (Interactive Connectivity Establishment)
 */
export const NEW_ICE_CANDIDATE = 'new-ice-candidate'; // Envoi de candidats ICE
export const ICE_CANDIDATE = 'ice-candidate'; // Candidat ICE (alias)

/**
 * Types de messages pour le switching de caméra
 */
export const SWITCH_CAM = 'switch-cam'; // Changement de caméra

/**
 * Types de messages d'information et d'erreur
 */
export const INFO = 'info'; // Message d'information
export const ERROR = 'error'; // Message d'erreur
export const HANG_UP = 'hang-up'; // Fin de la communication
export const HANGUP = 'hangup'; // Alias pour hang-up

/**
 * Types de messages pour le wake-up (réveil de la caméra)
 */
export const WAKE_UP = 'wake-up'; // Signal de réveil
export const WAKEUP = 'wakeup'; // Alias pour wake-up

/**
 * Types de réponses vidéo
 */
export const VIDEO_RESPONSE = 'video-response'; // Réponse à une requête vidéo
export const VIDEO_OFFER = 'video-offer'; // Offre SDP
export const VIDEO_ANSWER = 'video-answer'; // Réponse SDP

// ============================================================================
// CONSTANTES POUR LES STATUTS SFU
// ============================================================================

/**
 * Statuts possibles pour un SFU
 */
export const SFU_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  FAILED: 'failed',
  BACKUP: 'backup',
} as const;

/**
 * Rôles des clients dans le système SFU
 */
export const CLIENT_ROLE = {
  REGULAR_VIEWER: 'regular-viewer', // Viewer normal
  SFU_RELAY: 'sfu-relay', // SFU actif
  BACKUP_SFU: 'backup-sfu', // SFU de secours
} as const;

// ============================================================================
// CONSTANTES POUR LES TIMEOUTS ET INTERVALLES SFU
// ============================================================================

/**
 * Délais et intervalles pour la gestion SFU (en millisecondes)
 */
export const SFU_CONFIG = {
  HEARTBEAT_INTERVAL_MS: 10000, // Intervalle de heartbeat
  FAILOVER_TIMEOUT_MS: 5000, // Timeout avant failover
  VIEWER_REDIRECT_TIMEOUT_MS: 30000, // Timeout pour redirection des viewers
  MAX_RETRY_ATTEMPTS: 3, // Nombre maximum de tentatives
  SFU_CLEANUP_DELAY_MS: 2000, // Délai avant nettoyage SFU
} as const;
