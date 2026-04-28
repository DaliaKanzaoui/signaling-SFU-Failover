import { ElogID } from './custom.logger.constants';

export class KpiLogMetadata {
  private message: String;
  private elogId: ElogID;
  private clientConnectedCount: number;
  private cameraConnectedCount: number;
  private mobileConnectedCount: number;

  constructor(message: String, elogId: ElogID) {
    this.message = message;
    this.elogId = elogId;
  }

  public setClientConnectedCount(clientConnectedCount: number) {
    this.clientConnectedCount = clientConnectedCount;
  }

  public setCameraConnectedCount(cameraConnectedCount: number) {
    this.cameraConnectedCount = cameraConnectedCount;
  }

  public setMobileConnectedCount(mobileConnectedCount: number) {
    this.mobileConnectedCount = mobileConnectedCount;
  }
}
