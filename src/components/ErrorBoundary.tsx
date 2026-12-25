import { Component, type ReactNode } from 'react';
import Alert from 'react-bootstrap/Alert';

interface Props {
  children: ReactNode;
}

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <Alert variant="danger" className="m-3">
          An error occurred while loading the aquarium simulation.
        </Alert>
      );
    }
    return this.props.children;
  }
}
