/**
 * Auto-translate stub.
 *
 * This is the seam where real machine translation will plug in later —
 * e.g. an ONNX Runtime Web session running a translation model
 * (or a Transformers.js pipeline) entirely in the browser.
 *
 * The signature is intentionally async and locale-aware so the stub can be
 * swapped for a real implementation without touching the UI:
 *
 * ```ts
 * // future implementation sketch:
 * // const session = await ort.InferenceSession.create('/models/translator.onnx')
 * // const output = await session.run(buildFeeds(sourceValue, sourceLocale, targetLocale))
 * // return decode(output)
 * ```
 *
 * @param sourceValue  The original field value (taken from the source locale).
 * @param targetLocale The locale code the value should be translated into.
 * @param sourceLocale The locale code the value originates from.
 * @returns The "translated" value. The stub simply appends the target
 *          locale code to the original value.
 */
export const autoTranslate = async (
  sourceValue: string,
  targetLocale: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  sourceLocale?: string,
  // eslint-disable-next-line @typescript-eslint/require-await -- async signature is intentional; real impl will await a translation model
): Promise<string> => {
  return `${sourceValue} (${targetLocale})`
}
