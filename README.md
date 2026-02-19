# 🛡️ Worklite Offline v3

Login completo con OTP por Gmail.

## ⚙️ Configuración (IMPORTANTE)

Edita el archivo `.env` antes de iniciar:

```
MAIL_USER=tu_correo@gmail.com
MAIL_PASS=xxxx_xxxx_xxxx_xxxx
APP_URL=https://tu-dominio.com
```

### Cómo obtener la contraseña de Gmail:
1. Ve a myaccount.google.com/security
2. Activa **Verificación en 2 pasos**
3. Busca **Contraseñas de aplicaciones**
4. Crea una nueva → copia los 16 caracteres → pégala en MAIL_PASS

## 🚀 Instalar y correr

```bash
npm install
npm start
```

Abre: http://localhost:3001

## 📁 Estructura

```
worklite-v3/
├── server.js        ← Backend Node.js
├── package.json
├── .env             ← ⚠️ Configura aquí tu Gmail
├── data/
│   ├── users.json   ← Base de datos usuarios
│   └── otps.json    ← Códigos OTP temporales
└── public/
    ├── index.html   ← Frontend completo
    └── style.css    ← Estilos Worklite
```

## ✅ Funciones

- Login + Registro con validaciones
- Contraseñas encriptadas (bcryptjs)
- JWT real (365 días)
- Recuperación con código OTP de 6 dígitos
- El código expira en 10 minutos
- Correo bonito con el código enviado por Gmail
- Dashboard con lista de usuarios
- 100% offline (solo necesita internet para enviar correos)
