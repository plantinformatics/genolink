const SECRET_PARAMETERS = new Set([
  "gigwasessionid",
  "sessionid",
  "jsessionid",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "authtoken",
  "password",
  "passwd",
  "pwd",
  "secret",
  "clientsecret",
  "apikey",
  "authorization",
]);

const decode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

// Names are matched whole so that ordinary parameters such as pageToken stay
// readable. Bracketed names, for example user[password], are also checked.
const isSecretParameter = (name) =>
  decode(name)
    .split(/[[\]]/)
    .some((part) =>
      SECRET_PARAMETERS.has(part.replace(/[-_\s]/g, "").toLowerCase()),
    );

// Replaces secret query values and leaves every other character unchanged.
const redactUrlSecrets = (url) =>
  typeof url === "string"
    ? url.replace(/([?&])([^=&]*)=([^&]*)/g, (match, separator, name) =>
        isSecretParameter(name) ? `${separator}${name}=[REDACTED]` : match,
      )
    : url;

module.exports = redactUrlSecrets;
