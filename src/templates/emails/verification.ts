export const verificationTemplate = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Email Verification</title>
    <style>
      body {
        margin: 0;
        padding: 0;
        background-color: #f3f3f5;
      }
      table {
        border-collapse: collapse;
      }
      img {
        border: 0;
        display: block;
      }
      .container {
        max-width: 600px;
        width: 100%;
        margin: 0 auto;
      }
      @media only screen and (max-width: 620px) {
        .pad {
          padding: 16px !important;
        }
        .content {
          font-size: 16px !important;
        }
      }
    </style>
  </head>
  <body
    style="
      background-color: #f3f3f5;
      font-family:
        -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue',
        Arial;
    "
  >
    <div
      style="display: none; max-height: 0px; overflow: hidden; mso-hide: all"
    >
      Verify your account — the link expires in 24 hours.
    </div>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center" style="padding: 24px 16px">
          <table
            role="presentation"
            class="container"
            width="600"
            cellspacing="0"
            cellpadding="0"
            style="background: #ffffff; border-radius: 8px; overflow: hidden"
          >
            <tr>
              <td
                style="
                  background: #8000ff;
                  padding: 22px 24px;
                  text-align: left;
                  color: #ffffff;
                "
              >
                <h1 style="margin: 0; font-size: 20px; line-height: 1.1">
                  Email Verification
                </h1>
              </td>
            </tr>

            <tr>
              <td class="pad" style="padding: 24px">
                <p
                  style="margin: 0 0 18px 0; font-size: 16px; color: #111111"
                  class="content"
                >
                  Hello <strong>{{name}}</strong>,
                </p>

                <p
                  style="margin: 0 0 22px 0; font-size: 15px; color: #333333"
                  class="content"
                >
                  Thank you for signing up. Please click the button below to
                  verify your email address and activate your account.
                </p>

                <a
                  href="{{verificationUrl}}"
                  style="
                    margin: 12px auto 26px;
                    display: block;
                    padding: 12px 22px;
                    text-align: center;
                    text-decoration: none;
                    background: #8000ff;
                    color: #ffffff;
                    border-radius: 6px;
                    font-weight: 600;
                    font-size: 15px;
                    width: max-content;
                  "
                  >Click here</a
                >

                <p style="margin: 0 0 12px 0; font-size: 13px; color: #666666">
                  Note: This verification link will
                  <strong>expire in 24 hours</strong> from the time this email
                  was sent. If it expires, you will need to request a new link.
                </p>

                <hr
                  style="
                    border: none;
                    border-top: 1px solid #eeeeee;
                    margin: 18px 0;
                  "
                />

                <p style="margin: 0; font-size: 13px; color: #777777">
                  If you did not request this, you can safely ignore this email.
                  We respect traditional working methods and value your privacy.
                </p>
              </td>
            </tr>
            <tr>
              <td
                style="
                  background: #fafafa;
                  padding: 16px 24px;
                  text-align: center;
                  font-size: 12px;
                  color: #999999;
                "
              >
                © <span id="year">{{year}}</span> — All rights reserved.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
