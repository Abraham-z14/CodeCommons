import CodeMirror from '@uiw/react-codemirror'
import { useTheme } from '../context/themeContext'

export default function ThemedCodeMirror(props) {
  const { theme } = useTheme()

  return <CodeMirror {...props} theme={theme} />
}
