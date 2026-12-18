interface ErrorMessageProps {
  message: string | null;
}

export function ErrorMessage({ message }: ErrorMessageProps) {
  return message ? <p className="error-message" role="alert">{message}</p> : null;
}
