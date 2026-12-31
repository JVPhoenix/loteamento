// Erros com mensagem que pode ser mostrada para quem está usando o site
export class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class ConflictError extends RequestError {
  constructor(message: string) {
    super(409, message);
  }
}
