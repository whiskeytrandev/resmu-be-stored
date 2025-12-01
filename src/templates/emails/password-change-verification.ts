export const passwordChangeVerificationTemplate = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Password Change Verification</title>
    <style>
      body {
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        background-color: #f8f9fa;
        margin: 0;
        padding: 20px;
      }
      .email-container {
        max-width: 600px;
        margin: 0 auto;
        background-color: #ffffff;
        border-radius: 8px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        overflow: hidden;
      }
      .header {
        background-color: #007bff;
        color: white;
        padding: 30px;
        text-align: center;
      }
      .header h1 {
        margin: 0;
        font-size: 24px;
      }
      .content {
        padding: 30px;
      }
      .security-icon {
        color: #007bff;
        font-size: 48px;
        text-align: center;
        margin-bottom: 20px;
      }
      .verification-code {
        background-color: #f8f9fa;
        border: 2px solid #007bff;
        border-radius: 8px;
        padding: 20px;
        margin: 20px 0;
        text-align: center;
      }
      .code {
        font-size: 32px;
        font-weight: bold;
        color: #007bff;
        letter-spacing: 4px;
        margin: 10px 0;
      }
      .warning {
        background-color: #fff3cd;
        border-left: 4px solid #ffc107;
        padding: 15px;
        margin: 20px 0;
      }
      .footer {
        background-color: #f8f9fa;
        padding: 20px;
        text-align: center;
        color: #6c757d;
        font-size: 14px;
      }
    </style>
  </head>
  <body>
    <div class="email-container">
      <div class="header">
        <h1>Password Change Verification</h1>
      </div>

      <div class="content">
        <div class="security-icon">🔐</div>

        <p>Hello {{name}},</p>

        <p>
          You have requested to change your password for your Portal account
          ({{email}}). Since you have two-factor authentication enabled, please
          use the verification code below to complete your password change:
        </p>

        <div class="verification-code">
          <p><strong>Your Verification Code:</strong></p>
          <div class="code">{{verificationCode}}</div>
          <p><small>This code will expire in {{expirationTime}}</small></p>
        </div>

        <p>
          Enter this code in the password change form to proceed with updating
          your password.
        </p>

        <div class="warning">
          <p><strong>Security Notice:</strong></p>
          <ul>
            <li>
              If you did not request this password change, please ignore this
              email
            </li>
            <li>Never share this verification code with anyone</li>
            <li>Contact support if you believe this is suspicious activity</li>
          </ul>
        </div>

        <p>
          If you need assistance, please contact our support team at
          {{supportEmail}}.
        </p>

        <p>
          Best regards,<br />
          The Cresmu Security Team
        </p>
      </div>
      <div class="footer">
        <p>&copy; {{year}} Portal. All rights reserved.</p>
        <p>
          This is an automated security message. Please do not reply to this
          email.
        </p>
      </div>
    </div>
  </body>
</html>`;
