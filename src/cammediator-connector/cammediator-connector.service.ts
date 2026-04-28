import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { KpiLogMetadata } from 'src/common/logger/custom.logger.kpi.logmetada';
import { ElogID } from 'src/common/logger/custom.logger.constants';

const axios = require('axios');

@Injectable()
export class CammediatorConnector implements OnModuleInit, OnModuleDestroy {
  private readonly cammediatorBaseUrl: string;
  private readonly logger = new Logger(CammediatorConnector.name);

  constructor(private configService: ConfigService) {
    /*this.cammediatorBaseUrl =
      this.consul.configs[
        this.configService.get('CONSUL_DIR') + CONSUL_URL_CAMMEDIATOR
      ].value;*/
  }

  isCameraConnected(clientId: string, callback) {
    callback(true);
    /*this.logger.log(
      new KpiLogMetadata(
        'Calling ' + URI_CAM_GET_EVENT + ' for camera ' + clientId,
        ElogID.CAM_MED_CONNECT_CALL,
      ),
    );
    axios
      .get(`${this.cammediatorBaseUrl}` + URI_CAM_GET_EVENT, {
        headers: {
          'CLIENT-IDENTIFIER': clientId.split('-')[1],
        },
      })
      .then((res) => {
        if (res.status === 200) {
          callback(true);
        } else {
          callback(false);
        }
      })
      .catch((error, res) => {
        this.logger.error(
          new KpiLogMetadata(
            URI_CAM_GET_EVENT + ' return ' + error + ' camera :' + clientId,
            ElogID.CAM_MED_CONNECT_CALL_ERROR,
          ),
        );
        callback(false);
      });*/
  }

  onModuleInit() {}

  onModuleDestroy() {}
}
