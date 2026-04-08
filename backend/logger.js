function logServerEvent(event, payload = {}) {
  console.log(JSON.stringify({
    scope: "orquestria-backend",
    event,
    createdAt: new Date().toISOString(),
    ...payload,
  }));
}

module.exports = { logServerEvent };
