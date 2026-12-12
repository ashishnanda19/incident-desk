// A labelled form field with an optional hint and inline error message.
// The input itself is passed as children so any element (input, select, textarea) works.
export default function Field({ id, label, error, hint, children }) {
  return (
    <div className={error ? 'field field-invalid' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}
