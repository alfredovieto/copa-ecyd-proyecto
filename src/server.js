const env = require('./config/env')
const app = require('./app')

app.listen(env.PORT, () => {
  console.log(`API Copa ECYD escuchando en el puerto ${env.PORT} (${env.NODE_ENV})`)
})
