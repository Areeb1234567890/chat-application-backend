const userSchema = require("../models/userModel");
const { AccessToken } = require("livekit-server-sdk");

const generateToken = async (roomName, participantId) => {
  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY,
    process.env.LIVEKIT_API_SECRET,
    {
      identity: participantId,
    }
  );
  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
  });
  return await at.toJwt();
};

const videoCall = async (data, io, users, socket) => {
  const { callerId, receiverId } = data;

  const callerDoc = await userSchema.findById(callerId);
  const receiverDoc = await userSchema.findById(receiverId);

  const caller = (({ password, profileImagePublicId, bio, __v, ...rest }) =>
    rest)(callerDoc.toObject());
  const receiver = (({ password, profileImagePublicId, bio, __v, ...rest }) =>
    rest)(receiverDoc.toObject());

  const receiverSocket = users.find((user) => user.userId === receiverId);
  const CallerSocket = users.find((user) => user.userId === callerId);

  if (receiverSocket) {
    io.to(receiverSocket.socketId).emit("incomming-Video_call", {
      caller,
    });
  }
  io.to(CallerSocket.socketId).emit("receiver_Data-video_call", {
    receiver,
  });
};

const declineCall = (data, io, users) => {
  const callerId = data;
  const callerSocket = users.find((user) => user.userId === callerId);

  if (callerSocket) {
    io.to(callerSocket.socketId).emit("call-declined");
  }
};

const cancelCall = (data, io, users) => {
  const receiverId = data;
  const receiverSocket = users.find((user) => user.userId === receiverId);

  if (receiverSocket) {
    io.to(receiverSocket.socketId).emit("call-cancelled");
  }
};

const acceptedCall = async (data, io, users, socket) => {
  const { id } = data; // id is callerId

  const receiver = users.find((user) => user.socketId === socket.id);
  const receiverId = receiver ? receiver.userId : null;

  if (!receiverId) {
    console.error("Receiver not found for socket", socket.id);
    return;
  }

  const roomName = `room_${id}_${receiverId}`;
  const callerToken = await generateToken(roomName, id);
  const receiverToken = await generateToken(roomName, receiverId);

  const callerSocket = users.find((user) => user.userId === id);

  if (callerSocket) {
    io.to(callerSocket.socketId).emit("call-accepted-by-receiver", {
      token: callerToken,
      roomName,
    });
  }

  socket.emit("token-generated", {
    token: receiverToken,
    roomName,
  });
};

module.exports = { videoCall, declineCall, cancelCall, acceptedCall };
