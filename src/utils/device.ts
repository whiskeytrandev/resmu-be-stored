import crypto from 'crypto';
import { Request } from 'express';

import { DeviceType } from '../models/device';

export interface DeviceInfo {
  deviceId: string;
  deviceName: string;
  deviceType: DeviceType;
  browser: string;
  os: string;
  ipAddress: string;
}

export interface LocationInfo {
  country?: string;
  region?: string;
  city?: string;
}

export class DeviceUtil {
  /**
   * Extract device information from request
   */
  static extractDeviceInfo(req: Request): DeviceInfo {
    const userAgent = req.headers['user-agent'] || '';
    const ipAddress = this.getClientIP(req);

    // Parse user agent
    const browser = this.parseBrowser(userAgent);
    const os = this.parseOS(userAgent);
    const deviceType = this.parseDeviceType(userAgent) as DeviceType;

    // Generate unique device ID based on user agent and other factors
    const deviceId = this.generateDeviceId(userAgent, ipAddress);

    // Generate user-friendly device name
    const deviceName = this.generateDeviceName(browser, os, deviceType);

    return {
      deviceId,
      deviceName,
      deviceType,
      browser,
      os,
      ipAddress,
    };
  }

  /**
   * Get client IP address
   */
  private static getClientIP(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'] as string;
    const realIP = req.headers['x-real-ip'] as string;

    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }

    if (realIP) {
      return realIP;
    }

    return (
      req.connection.remoteAddress || req.socket.remoteAddress || 'unknown'
    );
  }

  /**
   * Parse browser from user agent
   */
  private static parseBrowser(userAgent: string): string {
    const browsers = [
      { name: 'Chrome', regex: /Chrome\/([0-9.]+)/ },
      { name: 'Firefox', regex: /Firefox\/([0-9.]+)/ },
      { name: 'Safari', regex: /Safari\/([0-9.]+)/ },
      { name: 'Edge', regex: /Edg\/([0-9.]+)/ },
      { name: 'Opera', regex: /Opera\/([0-9.]+)/ },
      { name: 'Internet Explorer', regex: /MSIE ([0-9.]+)/ },
    ];

    for (const browser of browsers) {
      const match = userAgent.match(browser.regex);
      if (match) {
        return `${browser.name} ${match[1].split('.')[0]}`;
      }
    }

    return 'Unknown Browser';
  }

  /**
   * Parse operating system from user agent
   */
  private static parseOS(userAgent: string): string {
    const systems = [
      { name: 'Windows 11', regex: /Windows NT 10.0.*Win64.*x64/ },
      { name: 'Windows 10', regex: /Windows NT 10.0/ },
      { name: 'Windows 8.1', regex: /Windows NT 6.3/ },
      { name: 'Windows 8', regex: /Windows NT 6.2/ },
      { name: 'Windows 7', regex: /Windows NT 6.1/ },
      { name: 'macOS', regex: /Mac OS X ([0-9._]+)/ },
      { name: 'iOS', regex: /iPhone OS ([0-9._]+)/ },
      { name: 'Android', regex: /Android ([0-9.]+)/ },
      { name: 'Linux', regex: /Linux/ },
      { name: 'Ubuntu', regex: /Ubuntu/ },
    ];

    for (const system of systems) {
      const match = userAgent.match(system.regex);
      if (match) {
        if (match[1]) {
          const version = match[1]
            .replace(/_/g, '.')
            .split('.')
            .slice(0, 2)
            .join('.');
          return `${system.name} ${version}`;
        }
        return system.name;
      }
    }

    return 'Unknown OS';
  }

  /**
   * Parse device type from user agent
   */
  private static parseDeviceType(userAgent: string): DeviceType {
    if (
      /Mobile|Android|iPhone|iPad|iPod|BlackBerry|Windows Phone/i.test(
        userAgent
      )
    ) {
      if (/iPad|Tablet/i.test(userAgent)) {
        return DeviceType.TABLET;
      }
      return DeviceType.MOBILE;
    }

    if (/Windows|Macintosh|Linux/i.test(userAgent)) {
      return DeviceType.DESKTOP;
    }

    return DeviceType.UNKNOWN;
  }

  /**
   * Generate unique device ID
   */
  private static generateDeviceId(
    userAgent: string,
    ipAddress: string
  ): string {
    // Create a hash based on user agent and IP (not perfect but reasonably unique)
    const hash = crypto
      .createHash('sha256')
      .update(userAgent + ipAddress)
      .digest('hex');

    return hash.substring(0, 32);
  }

  /**
   * Generate user-friendly device name
   */
  private static generateDeviceName(
    browser: string,
    os: string,
    deviceType: DeviceType
  ): string {
    const typeMap = {
      mobile: 'Mobile',
      desktop: 'Desktop',
      tablet: 'Tablet',
      unknown: 'Device',
    };

    const deviceTypeLabel = typeMap[deviceType] || 'Device';

    // Extract main OS name
    const mainOS = os.split(' ')[0];

    // Extract main browser name
    const mainBrowser = browser.split(' ')[0];

    return `${deviceTypeLabel} • ${mainOS} • ${mainBrowser}`;
  }

  /**
   * Check if device information indicates same device
   */
  static isSameDevice(device1: DeviceInfo, device2: DeviceInfo): boolean {
    return device1.deviceId === device2.deviceId;
  }

  /**
   * Get location info from IP (placeholder - integrate with IP geolocation service)
   */
  static async getLocationFromIP(ipAddress: string): Promise<LocationInfo> {
    // Placeholder implementation
    // In production, integrate with services like MaxMind GeoIP2, ipapi.co, etc.

    if (
      ipAddress === '127.0.0.1' ||
      ipAddress === '::1' ||
      ipAddress === 'unknown'
    ) {
      return {
        country: 'Local',
        region: 'Local',
        city: 'Local',
      };
    }

    // Mock location data - replace with actual IP geolocation service
    return {
      country: 'Unknown',
      region: 'Unknown',
      city: 'Unknown',
    };
  }

  /**
   * Format device info for display
   */
  static formatDeviceInfo(
    device: DeviceInfo & { location?: LocationInfo }
  ): string {
    const parts = [];

    if (device.deviceName) {
      parts.push(device.deviceName);
    }

    if (device.location && device.location.city !== 'Unknown') {
      parts.push(`${device.location.city}, ${device.location.country}`);
    }

    if (device.ipAddress && device.ipAddress !== 'unknown') {
      parts.push(`IP: ${device.ipAddress}`);
    }

    return parts.join(' • ');
  }
}
