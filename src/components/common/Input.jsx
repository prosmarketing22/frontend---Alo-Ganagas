import { PasswordInput } from './PasswordInput';
import '../../styles/components/login.css';

export const Input = ({
  type = 'text',
  id,
  name,
  value,
  onChange,
  placeholder,
  disabled = false,
  error = false,
  autoComplete,
  required = false
}) => {
  const className = 'input' + (error ? ' input--error' : '');

  const inputProps = {
    id,
    name,
    value,
    onChange,
    placeholder,
    disabled,
    className,
    autoComplete,
    required
  };

  if (type === 'password') {
    return <PasswordInput {...inputProps} />;
  }

  return <input type={type} {...inputProps} />;
};
