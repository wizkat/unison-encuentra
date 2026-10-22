// lucide-react-native se publica como ESM (.mjs), que Jest no transforma.
// Los íconos no son objeto de prueba: cada export se reemplaza por un
// componente vacío con el nombre del ícono.
const { View } = require('react-native')
const React = require('react')

const cache = {}

module.exports = new Proxy(
  { __esModule: true },
  {
    get(target, name) {
      if (name in target) return target[name]
      if (!cache[name]) {
        const Icon = (props) => React.createElement(View, { testID: `icon-${String(name)}`, ...props })
        Icon.displayName = String(name)
        cache[name] = Icon
      }
      return cache[name]
    },
  },
)
