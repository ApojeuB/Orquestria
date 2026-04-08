const { USERS_FILE, ROOMS_FILE } = require("./config");
const { ensureRoomShape, ensureUserShape } = require("./models");
const { readJsonFile, writeJsonFile } = require("./store");

function readUsers() {
  const users = readJsonFile(USERS_FILE).map(ensureUserShape);
  writeJsonFile(USERS_FILE, users);
  return users;
}

function writeUsers(users) {
  writeJsonFile(USERS_FILE, users);
}

function findUser(username) {
  return readUsers().find((entry) => entry.username === username);
}

function readRooms() {
  const rooms = readJsonFile(ROOMS_FILE).map(ensureRoomShape);
  writeJsonFile(ROOMS_FILE, rooms);
  return rooms;
}

function writeRooms(rooms) {
  writeJsonFile(ROOMS_FILE, rooms);
}

module.exports = { readUsers, writeUsers, findUser, readRooms, writeRooms };
