const fs   = require('fs')
const path = require('path')

// Leer .env sin dotenv
try {
  fs.readFileSync(path.join(__dirname,'.env'),'utf8').split('\n').forEach(line=>{
    line=line.trim(); if(!line||line.startsWith('#')) return
    const idx=line.indexOf('='); if(idx>0) process.env[line.slice(0,idx).trim()]=line.slice(idx+1).trim()
  })
} catch(e){}

const express    = require('express')
const bcrypt     = require('bcryptjs')
const jwt        = require('jsonwebtoken')
const cors       = require('cors')
const nodemailer = require('nodemailer')

const app        = express()
const PORT       = process.env.PORT    || 3001
const JWT_SECRET = process.env.JWT_SECRET || 'worklite_secret_2024'

app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname,'public')))

// ── DB ───────────────────────────────────────────────────
const DB_U = path.join(__dirname,'data','users.json')
const DB_O = path.join(__dirname,'data','otps.json')
const rdb  = f => { try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return[]} }
const wdb  = (f,d) => fs.writeFileSync(f,JSON.stringify(d,null,2))

// ── MAILER ───────────────────────────────────────────────
const mailer = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS }
})

function genOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

async function sendOTP(to, name, otp) {
  await mailer.sendMail({
    from: `"Worklite App" <${process.env.MAIL_USER}>`,
    to,
    subject: `🔐 Tu código de verificación: ${otp}`,
    html: `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:2rem;border:2px solid #06b6d4;border-radius:1rem;">
      <h1 style="color:#06b6d4;text-align:center;letter-spacing:3px;margin-bottom:1.5rem;">WORKLITE</h1>
      <h2 style="color:#111827;margin-bottom:.5rem;">Hola, ${name} 👋</h2>
      <p style="color:#6b7280;margin-bottom:1.5rem;">Tu código para restablecer la contraseña es:</p>
      <div style="text-align:center;margin:1.5rem 0;">
        <div style="display:inline-block;background:#f0fdff;border:2px solid #06b6d4;border-radius:1rem;padding:1rem 2.5rem;">
          <span style="font-size:2.5rem;font-weight:900;letter-spacing:.5rem;color:#06b6d4;">${otp}</span>
        </div>
      </div>
      <p style="color:#6b7280;font-size:.9rem;text-align:center;">⏱ Este código expira en <strong>10 minutos</strong></p>
      <p style="color:#9ca3af;font-size:.8rem;text-align:center;margin-top:1rem;">Si no solicitaste esto, ignora este correo.</p>
      <hr style="border:1px solid #e5e7eb;margin:1.5rem 0;">
      <p style="color:#9ca3af;font-size:.75rem;text-align:center;">© Worklite App — Software HSE de Prevención de Riesgos</p>
    </div>`
  })
}

// ── AUTH MIDDLEWARE ──────────────────────────────────────
function auth(req,res,next){
  const token=(req.headers.authorization||'').split(' ')[1]
  if(!token) return res.status(401).json({msg:'error',data:'Token requerido'})
  try{req.user=jwt.verify(token,JWT_SECRET);next()}
  catch{res.status(401).json({msg:'error',data:'Token inválido'})}
}

// ════════════════════════════════════════════════════════
// API ROUTES
// ════════════════════════════════════════════════════════

// REGISTRO
app.post('/api/register', async (req,res)=>{
  const {name,email,password}=req.body||{}
  if(!name||!email||!password) return res.json({msg:'error',data:'Todos los campos son requeridos'})
  if(password.length<6) return res.json({msg:'error',data:'La contraseña debe tener mínimo 6 caracteres'})
  const users=rdb(DB_U)
  if(users.find(u=>u.email===email)) return res.json({msg:'error',data:'El correo ya está registrado'})
  users.push({id:Date.now(),name,email,password:await bcrypt.hash(password,10),role:0,createdAt:new Date().toISOString()})
  wdb(DB_U,users)
  res.json({msg:'ok',data:'¡Cuenta creada exitosamente!'})
})

// LOGIN
app.post('/api/login', async (req,res)=>{
  const {email,password}=req.body||{}
  if(!email||!password) return res.json({msg:'error',data:'Correo y contraseña requeridos'})
  const user=rdb(DB_U).find(u=>u.email===email)
  if(!user||!(await bcrypt.compare(password,user.password)))
    return res.json({msg:'error',data:'Credenciales incorrectas'})
  const token=jwt.sign({id:user.id,name:user.name,email:user.email,role:user.role},JWT_SECRET,{expiresIn:'365d'})
  res.json({msg:'ok',token,user:{id:user.id,name:user.name,email:user.email,role:user.role}})
})

// ENVIAR OTP
app.post('/api/forgot', async (req,res)=>{
  const {email}=req.body||{}
  if(!email) return res.json({msg:'error',data:'Ingresa tu correo'})
  const user=rdb(DB_U).find(u=>u.email===email)
  if(!user) return res.json({msg:'error',data:'No existe una cuenta con ese correo'})
  const otp     = genOTP()
  const expires = Date.now()+600000 // 10 minutos
  const otps    = rdb(DB_O).filter(o=>o.email!==email)
  otps.push({email,otp,expires})
  wdb(DB_O,otps)
  try{
    await sendOTP(email,user.name,otp)
    res.json({msg:'ok',data:'Código enviado a tu correo. Válido por 10 minutos.'})
  }catch(e){
    console.error('Error email:',e.message)
    res.json({msg:'error',data:'No se pudo enviar el correo. Verifica MAIL_USER y MAIL_PASS en el archivo .env'})
  }
})

// VERIFICAR OTP
app.post('/api/verify-otp', (req,res)=>{
  const {email,otp}=req.body||{}
  if(!email||!otp) return res.json({msg:'error',data:'Datos incompletos'})
  const record=rdb(DB_O).find(o=>o.email===email&&o.otp===otp&&o.expires>Date.now())
  if(!record) return res.json({msg:'error',data:'Código incorrecto o expirado'})
  res.json({msg:'ok',data:'Código verificado correctamente'})
})

// NUEVA CONTRASEÑA
app.post('/api/reset', async (req,res)=>{
  const {email,otp,password}=req.body||{}
  if(!email||!otp||!password) return res.json({msg:'error',data:'Datos incompletos'})
  if(password.length<6) return res.json({msg:'error',data:'Contraseña mínimo 6 caracteres'})
  const otps=rdb(DB_O)
  const record=otps.find(o=>o.email===email&&o.otp===otp&&o.expires>Date.now())
  if(!record) return res.json({msg:'error',data:'Código incorrecto o expirado'})
  const users=rdb(DB_U)
  const idx=users.findIndex(u=>u.email===email)
  if(idx===-1) return res.json({msg:'error',data:'Usuario no encontrado'})
  users[idx].password=await bcrypt.hash(password,10)
  wdb(DB_U,users)
  wdb(DB_O,otps.filter(o=>o.email!==email))
  res.json({msg:'ok',data:'Contraseña actualizada exitosamente'})
})

// PERFIL
app.get('/api/me', auth, (req,res)=>{
  const user=rdb(DB_U).find(u=>u.id===req.user.id)
  if(!user) return res.json({msg:'error',data:'No encontrado'})
  const {password,...safe}=user
  res.json({msg:'ok',user:safe})
})

// USUARIOS
app.get('/api/users', auth, (req,res)=>{
  res.json({msg:'ok',users:rdb(DB_U).map(({password,...u})=>u)})
})

// FALLBACK
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')))

app.listen(PORT,()=>{
  console.log('\n  ╔══════════════════════════════════════╗')
  console.log('  ║   ✅  WORKLITE INICIADO              ║')
  console.log('  ║   🌐  http://localhost:'+PORT+'          ║')
  console.log('  ║   📧  Gmail OTP activado             ║')
  console.log('  ║   🔐  JWT + bcryptjs activos         ║')
  console.log('  ╚══════════════════════════════════════╝\n')
})
