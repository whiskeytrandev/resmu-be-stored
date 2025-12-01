import {
  createdByAdminTemplate,
  newDeviceLoginTemplate,
  passwordChangeVerificationTemplate,
  passwordResetTemplate,
  userBanNotificationTemplate,
  verificationTemplate,
  welcomeTemplate,
} from '../templates/emails';

export interface TemplateData {
  [key: string]: string | number | boolean | undefined;
}

export class TemplateUtil {
  private static templates: Record<string, string> = {
    welcome: welcomeTemplate,
    verification: verificationTemplate,
    'password-reset': passwordResetTemplate,
    'new-device-login': newDeviceLoginTemplate,
    'user-ban-notification': userBanNotificationTemplate,
    'created-by-admin': createdByAdminTemplate,
    'password-change-verification': passwordChangeVerificationTemplate,
  };

  /**
   * Render email template with data
   */
  static async renderTemplate(
    templateName: string,
    data: TemplateData
  ): Promise<string> {
    try {
      const template = this.templates[templateName];

      if (!template) {
        throw new Error(
          `Template ${templateName} not found. Available templates: ${Object.keys(this.templates).join(', ')}`
        );
      }

      // Replace placeholders with actual data
      return this.replacePlaceholders(template, data);
    } catch (error) {
      throw new Error(
        `Failed to render template ${templateName}: ${(error as Error).message}`
      );
    }
  }

  /**
   * Replace placeholders in template with data
   */
  private static replacePlaceholders(
    template: string,
    data: TemplateData
  ): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const value = data[key];
      return value !== undefined ? String(value) : match;
    });
  }

  /**
   * Generate text version from HTML (basic implementation)
   */
  static htmlToText(html: string): string {
    return (
      html
        // Remove HTML tags
        .replace(/<[^>]*>/g, '')
        // Replace multiple spaces/newlines with single space
        .replace(/\s+/g, ' ')
        // Remove leading/trailing whitespace
        .trim()
        // Add proper line breaks for readability
        .replace(/\. /g, '.\n')
        .replace(/: /g, ':\n')
        .replace(/\n\s+\n/g, '\n\n')
    );
  }

  /**
   * Validate template data
   */
  static validateTemplateData(
    templateName: string,
    data: TemplateData,
    requiredFields: string[]
  ): void {
    const missingFields = requiredFields.filter(
      field =>
        data[field] === undefined || data[field] === null || data[field] === ''
    );

    if (missingFields.length > 0) {
      throw new Error(
        `Missing required fields for template ${templateName}: ${missingFields.join(
          ', '
        )}`
      );
    }
  }

  /**
   * Get available templates
   */
  static getAvailableTemplates(): string[] {
    return Object.keys(this.templates);
  }

  /**
   * Check if template exists
   */
  static templateExists(templateName: string): boolean {
    return templateName in this.templates;
  }
}
