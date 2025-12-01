export const welcomeTemplate = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Welcome Email</title>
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
      Welcome to our platform!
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
                  Welcome to Our Platform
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
                  We're excited to have you on board! Explore the features,
                  connect with others, and make the most of your experience with
                  us.
                </p>

                <p style="margin: 0 0 12px 0; font-size: 13px; color: #666666">
                  If you have any questions, feel free to reach out to our
                  support team at any time.
                </p>

                <hr
                  style="
                    border: none;
                    border-top: 1px solid #eeeeee;
                    margin: 18px 0;
                  "
                />

                <p style="margin: 0; font-size: 13px; color: #777777">
                  Thank you for joining us, and welcome to the community!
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
