export class ReaderBookUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderBookUnavailableError';
  }
}

export class ReaderResourceUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderResourceUnavailableError';
  }
}
