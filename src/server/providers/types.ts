export type ProviderStatus =
  { status: 'pending' } | { status: 'success'; resultUrl: string } | { status: 'failed'; message?: string };

/**
 * What RackFit needs from any photo try-on service. Implementations translate
 * their own errors into TryOnError, so callers never see provider codes.
 */
export interface TryOnProvider {
  /** Anything but "live" must be labelled as a stand-in wherever it is shown. */
  readonly mode: 'live' | 'simulated';
  /** Returns a reference valid for at least `imageTtlSeconds`. */
  uploadImage(image: Buffer, contentType: 'image/jpeg' | 'image/png'): Promise<string>;
  readonly imageTtlSeconds: number;
  start(input: { personImageId: string; garmentImageId: string; title: string; idempotencyKey: string }): Promise<{ id: string }>;
  check(id: string): Promise<ProviderStatus>;
  /** Streams a finished image. Implementations only fetch from hosts they own. */
  openResult(resultUrl: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string }>;
}
