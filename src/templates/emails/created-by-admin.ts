export const createdByAdminTemplate = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Account Created</title>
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
      Your account has been created by the system.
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
                  Your Account Has Been Created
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
                  An account has been created for you by our system. Below are
                  your login details:
                </p>

                <table
                  role="presentation"
                  cellspacing="0"
                  cellpadding="0"
                  style="margin: 0 0 22px 0; font-size: 14px; color: #333333"
                >
                  <tr>
                    <td><strong>Email:</strong></td>
                    <td>{{email}}</td>
                  </tr>
                  <tr>
                    <td><strong>Password:</strong></td>
                    <td>{{password}}</td>
                  </tr>
                </table>

                <p style="margin: 0 0 12px 0; font-size: 13px; color: #666666">
                  For security reasons, we recommend changing your password
                  after your first login.
                </p>

                <hr
                  style="
                    border: none;
                    border-top: 1px solid #eeeeee;
                    margin: 18px 0;
                  "
                />

                <p style="margin: 0; font-size: 13px; color: #777777">
                  If you did not expect this account, please contact our support
                  team immediately.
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
