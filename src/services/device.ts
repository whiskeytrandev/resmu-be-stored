import { Device, DeviceDoc } from '../models/device';
import { User } from '../models/user';
import { IdLike } from '../types/like';
import { DeviceInfo, LocationInfo } from '../utils/device';
import { logger } from '../utils/logger';
import PasswordUtil from '../utils/password';
import emailService from './email';

export interface CreateOrUpdateDeviceParams {
  userId: IdLike;
  deviceInfo: DeviceInfo;
  refreshToken: string;
  location?: LocationInfo;
}

export interface DeactivateDeviceParams {
  userId: IdLike;
  refreshToken?: string;
  deviceId?: string;
}

class DeviceService {
  /**
   * Create or update device for user login
   * If device exists, update it; otherwise create new one
   */
  async createOrUpdateDevice(
    params: CreateOrUpdateDeviceParams
  ): Promise<DeviceDoc> {
    const { userId, deviceInfo, refreshToken, location } = params;

    // Hash refresh token for storage
    const hashedRefreshToken = PasswordUtil.hashToken(refreshToken);

    // Check if device already exists for this user
    const existingDevice = await Device.findOne({
      userId,
      deviceId: deviceInfo.deviceId,
    }).select('+refreshToken');

    let device: DeviceDoc;
    let isNewDevice = false;

    if (existingDevice) {
      // Update existing device
      device = existingDevice;
      device.deviceName = deviceInfo.deviceName;
      device.deviceType = deviceInfo.deviceType;
      device.browser = deviceInfo.browser;
      device.os = deviceInfo.os;
      device.ipAddress = deviceInfo.ipAddress;
      device.refreshToken = hashedRefreshToken;
      device.isActive = true;
      device.lastUsed = new Date();

      if (location) {
        device.location = {
          country: location.country,
          region: location.region,
          city: location.city,
        };
      }
    } else {
      // Create new device
      isNewDevice = true;
      device = new Device({
        userId,
        deviceId: deviceInfo.deviceId,
        deviceName: deviceInfo.deviceName,
        deviceType: deviceInfo.deviceType,
        browser: deviceInfo.browser,
        os: deviceInfo.os,
        ipAddress: deviceInfo.ipAddress,
        refreshToken: hashedRefreshToken,
        isActive: true,
        lastUsed: new Date(),
        location: location
          ? {
              country: location.country,
              region: location.region,
              city: location.city,
            }
          : undefined,
      });
    }

    await device.save();

    // Send email notification for new device login
    if (isNewDevice) {
      try {
        // Get user email for notification
        const user = await User.findById(userId).select('email personalInfo');

        if (user) {
          await emailService.sendNewDeviceLoginEmail({
            name: user.personalInfo.firstName,
            email: user.email,
            deviceName: deviceInfo.deviceName,
            browser: deviceInfo.browser,
            os: deviceInfo.os,
            ipAddress: deviceInfo.ipAddress,
            location: location
              ? `${location.city || ''}, ${location.country || ''}`.trim()
              : 'Unknown',
            loginTime: new Date().toISOString(),
          });
        }
      } catch (error) {
        // Log error but don't fail the login process
        logger.warn('Failed to send new device login email', {
          userId,
          error: (error as Error).message,
        });
      }
    }

    return device;
  }

  /**
   * Deactivate device on logout
   */
  async deactivateDevice(params: DeactivateDeviceParams): Promise<void> {
    const { userId, refreshToken, deviceId } = params;

    let device: DeviceDoc | null = null;

    if (refreshToken) {
      // Find device by hashed refresh token
      const hashedRefreshToken = PasswordUtil.hashToken(refreshToken);
      device = await Device.findOne({
        userId,
        refreshToken: hashedRefreshToken,
      }).select('+refreshToken');
    } else if (deviceId) {
      // Find device by deviceId
      device = await Device.findOne({
        userId,
        deviceId,
      });
    }

    if (!device) {
      // Device not found - might have been deleted or already deactivated
      // Don't throw error, just log and return
      logger.debug('Device not found for deactivation', {
        userId,
        hasRefreshToken: !!refreshToken,
        hasDeviceId: !!deviceId,
      });
      return;
    }

    // Deactivate device
    device.isActive = false;
    device.lastUsed = new Date();
    await device.save();
  }
}

const deviceService = new DeviceService();

export default deviceService;
