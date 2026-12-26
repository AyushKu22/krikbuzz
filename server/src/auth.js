import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from './models.js'

const reply = u => {
  const user = { id: String(u._id), email: u.email, name: u.name, role: u.role }
  return { token: jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '7d' }), user }
}

export async function signup(req, res) {
  const { email, password, name } = req.body ?? {}
  if (!String(email).includes('@') || String(password ?? '').length < 6 || !name)
    return res.status(400).json({ error: 'Valid email, name and 6+ character password needed' })
  try {
    const hash = await bcrypt.hash(String(password), 10)
    res.status(201).json(reply(await User.create({ email: String(email), name: String(name), hash })))
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Email already registered' })
    throw e
  }
}

export async function login(req, res) {
  const { email, password } = req.body ?? {}
  const u = await User.findOne({ email: String(email).toLowerCase() })
  if (!u || !(await bcrypt.compare(String(password), u.hash)))
    return res.status(401).json({ error: 'Wrong email or password' })
  res.json(reply(u))
}

export function auth(role) {
  return (req, res, next) => {
    try {
      req.user = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({ error: 'Please log in' })
    }
    if (role && req.user.role !== role) return res.status(403).json({ error: 'Not allowed' })
    next()
  }
}

export async function seedAdmin() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env
  if (email && !(await User.exists({ email })))
    await User.create({ email, name: 'Admin', role: 'admin', hash: await bcrypt.hash(password, 10) })
}