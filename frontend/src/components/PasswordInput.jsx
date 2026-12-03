import { useState } from "react";

/** Reusable accessible password field with a working show/hide control. */
export default function PasswordInput({
    className = "form-control",
    wrapperClassName = "input-group",
    id,
    name,
    value,
    onChange,
    placeholder,
    autoComplete = "new-password",
    minLength,
    maxLength,
    required = false,
    disabled = false,
    ...inputProps
}) {
    const [visible, setVisible] = useState(false);

    return (
        <div className={wrapperClassName}>
            <input
                {...inputProps}
                id={id}
                name={name}
                type={visible ? "text" : "password"}
                className={className}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                autoComplete={autoComplete}
                minLength={minLength}
                maxLength={maxLength}
                required={required}
                disabled={disabled}
            />
            <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setVisible((current) => !current)}
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                title={visible ? "Hide password" : "Show password"}
                disabled={disabled}
            >
                <i className={`bi ${visible ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
            </button>
        </div>
    );
}
