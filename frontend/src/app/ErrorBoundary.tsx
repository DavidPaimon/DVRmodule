import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorState } from '../shared/ui'

interface Props {
  children: ReactNode
}

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Error de interfaz:', error.message, info.componentStack)
  }

  render() {
    if (this.state.failed) {
      return (
        <ErrorState
          title="Esta pantalla falló"
          message="Ocurrió un error inesperado. Puedes reintentar o recargar la página."
          onRetry={() => this.setState({ failed: false })}
        />
      )
    }
    return this.props.children
  }
}
