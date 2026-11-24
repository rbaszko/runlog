/**
 * Po nieudanej walidacji klienta przenosi fokus na pierwsze pole z `aria-invalid="true"`,
 * żeby czytnik ekranu odczytał to pole razem z komunikatem błędu (`aria-describedby`).
 * `requestAnimationFrame` czeka, aż React wyrenderuje `aria-invalid` po `setErrors`.
 */
export function focusFirstInvalidField(form: HTMLFormElement) {
  requestAnimationFrame(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  });
}
