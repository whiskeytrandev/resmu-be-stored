export const userBanNotificationTemplate = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Account Suspension Notice</title>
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
        background-color: #dc3545;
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
      .warning-icon {
        color: #dc3545;
        font-size: 48px;
        text-align: center;
        margin-bottom: 20px;
      }
      .ban-details {
        background-color: #f8f9fa;
        border-left: 4px solid #dc3545;
        padding: 20px;
        margin: 20px 0;
      }
      .ban-details h3 {
        margin-top: 0;
        color: #dc3545;
      }
      .footer {
        background-color: #f8f9fa;
        padding: 20px;
        text-align: center;
        color: #6c757d;
        font-size: 14px;
      }
      .contact-info {
        margin-top: 20px;
        padding: 15px;
        background-color: #e3f2fd;
        border-radius: 4px;
      }
    </style>
  </head>
  <body>
    <div class="email-container">
      <div class="header">
        <h1>Account Suspension Notice</h1>
      </div>

      <div class="content">
        <div class="warning-icon">⚠️</div>

        <p>Dear {{name}},</p>

        <p>
          We regret to inform you that your account on Cresmu has been suspended
          due to a violation of our terms of service.
        </p>

        <div class="ban-details">
          <h3>Suspension Details</h3>
          <p><strong>Account:</strong> {{email}}</p>
          <p><strong>Suspended on:</strong> {{bannedAt}}</p>
          <p><strong>Reason:</strong> {{banReason}}</p>
          <p><strong>Duration:</strong> {{banExpires}}</p>
        </div>

        <p>
          During this suspension period, you will not be able to access your
          account or use our services.
        </p>

        <p>
          If you believe this suspension was made in error or you would like to
          appeal this decision, please contact our support team with the details
          above.
        </p>

        <div class="contact-info">
          <p><strong>Contact Support:</strong></p>
          <p>Email: {{supportEmail}}</p>
          <p>
            Please include your account email and suspension details when
            contacting us.
          </p>
        </div>

        <p>We appreciate your understanding and cooperation.</p>

        <p>
          Best regards,<br />
          The Cresmu Team
        </p>
      </div>
      <div class="footer">
        <p>&copy; {{year}} Cresmu. All rights reserved.</p>
        <p>This is an automated message. Please do not reply to this email.</p>
      </div>
    </div>
  </body>
</html>`;
