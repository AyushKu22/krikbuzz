import mongoose from 'mongoose'
const { Schema, model } = mongoose

export const User = model('User', new Schema({
  email: { type: String, unique: true, lowercase: true }, name: String, hash: String,
  role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
}))

const ball = new Schema({
  matchId: String, seq: Number, cycle: Number, innings: Number, over: Number, ballInOver: Number,
  batter: String, bowler: String, runs: Number, extras: Number, extraType: String,
  wicket: Boolean, legal: Boolean, inningsOver: Boolean, score: Object, commentary: String,
})
ball.index({ matchId: 1, seq: 1 }, { unique: true })
export const Ball = model('Ball', ball)

const prediction = new Schema({
  userId: Schema.Types.ObjectId, matchId: String, cycle: Number, innings: Number, over: Number,
  bucket: String, points: { type: Number, default: 0 },
})
prediction.index({ userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 }, { unique: true })
export const Prediction = model('Prediction', prediction)

export const Chat = model('Chat', new Schema(
  { matchId: String, userId: Schema.Types.ObjectId, name: String, text: String }, { timestamps: true }))

export const Line = model('Line', new Schema({ key: { type: String, unique: true }, text: String }))