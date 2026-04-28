// src/common/models/signaling.stats.ts

export class SignalingStats {
  private cameraConnectedCount: number = 0;
  private mobileConnectedCount: number = 0;

  incrementCameraConnectedCount() {
    this.cameraConnectedCount++;
  }

  decrementCameraConnectedCount() {
    if (this.cameraConnectedCount > 0) {
      this.cameraConnectedCount--;
    }
  }

  incrementMobileConnected() {
    this.mobileConnectedCount++;
  }

  decrementMobileConnected() {
    if (this.mobileConnectedCount > 0) {
      this.mobileConnectedCount--;
    }
  }

  getCameraConnectedCount(): number {
    return this.cameraConnectedCount;
  }

  getMobileConnectedCount(): number {
    return this.mobileConnectedCount;
  }

  getTotalClientConnectedCount(): number {
    return this.cameraConnectedCount + this.mobileConnectedCount;
  }
}
