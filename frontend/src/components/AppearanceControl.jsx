import { useTheme } from '../context/themeContext'

export default function AppearanceControl() {
  const { appearance, changeAppearance } = useTheme()

  return (
    <label className="appearance-control">
      <span>Appearance</span>

      <select
        value={appearance}
        onChange={event =>
          changeAppearance(event.target.value)
        }
      >
        <option value="dark">Dark mode</option>
        <option value="light">Light mode</option>
        <option value="auto">Automatic</option>
      </select>
    </label>
  )
}
