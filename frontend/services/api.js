export class ApiClient {
  async request(url, options = {}) {
    const response = await fetch(url, {
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.message || "Falha na requisicao.");
    }
    return payload;
  }

  me() { return this.request("/api/auth/me", { method: "GET" }); }
  login(username, password) { return this.request("/api/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }); }
  register(username, password) { return this.request("/api/auth/register", { method: "POST", body: JSON.stringify({ username, password }) }); }
  logout() { return this.request("/api/auth/logout", { method: "POST", body: "{}" }); }
  rooms() { return this.request("/api/rooms", { method: "GET" }); }
  createRoom(name) { return this.request("/api/rooms", { method: "POST", body: JSON.stringify({ name }) }); }
  joinRoom(roomId) { return this.request(`/api/rooms/${roomId}/join`, { method: "POST", body: "{}" }); }
  room(roomId) { return this.request(`/api/rooms/${roomId}`, { method: "GET" }); }
  roomState(roomId, sinceRevision = -1) { return this.request(`/api/rooms/${roomId}/state?sinceRevision=${sinceRevision}`, { method: "GET" }); }
  publishRoomState(roomId, state) { return this.request(`/api/rooms/${roomId}/state`, { method: "PUT", body: JSON.stringify({ state }) }); }
  sendRoomCommand(roomId, baseRevision, command) { return this.request(`/api/rooms/${roomId}/commands`, { method: "POST", body: JSON.stringify({ baseRevision, command }) }); }
  boosters() { return this.request("/api/profile/boosters", { method: "GET" }); }
  buyBooster(boosterId) { return this.request("/api/profile/boosters/buy", { method: "POST", body: JSON.stringify({ boosterId }) }); }
  openBooster(boosterId) { return this.request("/api/profile/boosters/open", { method: "POST", body: JSON.stringify({ boosterId }) }); }
  equipRelic(relicId) { return this.request("/api/profile/relic/equip", { method: "POST", body: JSON.stringify({ relicId }) }); }
}
