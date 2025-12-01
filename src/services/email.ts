import sgMail from '@sendgrid/mail';

import config from '../config';
import { logger } from '../utils/logger';
import { TemplateData, TemplateUtil } from '../utils/template';

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface VerificationEmailData {
  name: string;
  email: string;
  verificationToken: string;
}

export interface PasswordResetEmailData {
  name: string;
  email: string;
  resetToken: string;
}

export interface NewDeviceLoginData {
  name: string;
  email: string;
  deviceName: string;
  browser: string;
  os: string;
  ipAddress: string;
  location: string;
  loginTime: string;
}

export interface UserBanEmailData {
  name: string;
  email: string;
  banReason: string;
  bannedAt: string;
  banExpires?: string;
  supportEmail: string;
}

export interface PasswordChangeVerificationData {
  name: string;
  email: string;
  verificationCode: string;
}

export interface AdminCreatedUserEmailData {
  name: string;
  email: string;
  password: string;
}

export class EmailService {
  constructor() {}

  async sendEmail(options: EmailOptions): Promise<void> {
    sgMail.setApiKey(config.sendgrid.apiKey);

    const msg = {
      to: options.to,
      from: {
        email: config.sendgrid.fromEmail,
        name: config.sendgrid.fromName,
      },
      subject: options.subject,
      html: options.html,
      text: options.text || TemplateUtil.htmlToText(options.html),
    };

    await sgMail.send(msg);
  }

  async sendTemplateEmail(
    to: string,
    subject: string,
    templateName: string,
    templateData: TemplateData
  ): Promise<void> {
    try {
      const html = await TemplateUtil.renderTemplate(
        templateName,
        templateData
      );

      await this.sendEmail({
        to,
        subject,
        html,
      });
    } catch (error) {
      logger.error('Failed to send template email', {
        to,
        subject,
        templateName,
        error: (error as Error).message,
      });
    }
  }

  async sendVerificationEmail(data: VerificationEmailData): Promise<void> {
    const verificationUrl = `${config.client.verifyEmailUrl}?token=${data.verificationToken}`;

    this.sendTemplateEmail(
      data.email,
      'Verify Your Email Address',
      'verification',
      {
        name: data.name,
        verificationUrl,
        year: new Date().getFullYear(),
      }
    );
  }

  async sendPasswordResetEmail(data: PasswordResetEmailData): Promise<void> {
    const resetUrl = `${config.client.resetPasswordUrl}?token=${data.resetToken}`;

    this.sendTemplateEmail(
      data.email,
      'Password Reset Request',
      'password-reset',
      {
        name: data.name,
        resetUrl,
        year: new Date().getFullYear(),
      }
    );
  }

  async sendWelcomeEmail(name: string, email: string): Promise<void> {
    this.sendTemplateEmail(
      email,
      'Welcome! Your Account is Now Active',
      'welcome',
      {
        name,
        year: new Date().getFullYear(),
      }
    );
  }

  async sendNewDeviceLoginEmail(data: NewDeviceLoginData): Promise<void> {
    const manageDevicesUrl = `${config.client.url}/settings/devices`;
    const secureAccountUrl = `${config.client.url}/settings/security`;

    this.sendTemplateEmail(
      data.email,
      '🔐 New Device Login Alert - Security Notification',
      'new-device-login',
      {
        name: data.name,
        deviceName: data.deviceName,
        browser: data.browser,
        os: data.os,
        ipAddress: data.ipAddress,
        location: data.location,
        loginTime: data.loginTime,
        manageDevicesUrl,
        secureAccountUrl,
        year: new Date().getFullYear(),
      }
    );
  }

  async sendUserBanNotification(banData: UserBanEmailData): Promise<void> {
    const { name, email, banReason, bannedAt, banExpires, supportEmail } =
      banData;

    const templateData: TemplateData = {
      name,
      email,
      banReason,
      bannedAt,
      banExpires: banExpires || 'Permanent',
      supportEmail: supportEmail || config.email.from,
      year: new Date().getFullYear().toString(),
    };

    const html = await TemplateUtil.renderTemplate(
      'user-ban-notification',
      templateData
    );
    const text = `Account Suspension Notice\n\nDear ${name},\n\nYour account has been suspended.\nReason: ${banReason}\nSuspended on: ${bannedAt}\nDuration: ${banExpires || 'Permanent'}\n\nPlease contact support at ${supportEmail || config.email.from} for assistance.`;

    const emailOptions: EmailOptions = {
      to: email,
      subject: 'Account Suspension Notice - Cresmu',
      html,
      text,
    };

    this.sendEmail(emailOptions);
  }

  async sendAdminCreatedUserEmail(
    data: AdminCreatedUserEmailData
  ): Promise<void> {
    this.sendTemplateEmail(
      data.email,
      'Your Account Has Been Created',
      'created-by-admin',
      {
        name: data.name,
        email: data.email,
        password: data.password,
        year: new Date().getFullYear(),
      }
    );
  }
}

const emailService = new EmailService();
export default emailService;
