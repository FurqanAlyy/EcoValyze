import { useNavigate } from 'react-router';

import { findTaken } from '@/api/registration';
import { addresses } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { CheckboxGroup } from '@/components/CheckboxGroup';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { messages } from '@/utils/messages';

import { getTakenErrors, validateCompany } from './answers';
import styles from './Register.module.css';
import { useRegistration } from './RegistrationContext';
import { StepPage } from './StepPage';

const aside = {
  title: 'Have these ready',
  items: [
    ['Company registration', 'The certificate with your registration number'],
    ['NTN certificate', 'It must show the same company name'],
    ['Environmental approval', 'It must still be valid'],
  ],
} as const;

const categories = [
  { value: 'smartphone', label: 'Smartphones' },
  { value: 'laptop', label: 'Laptops' },
  { value: 'tablet', label: 'Tablets' },
] as const;

export function CompanyStep() {
  const { company, setCompany, errors, setErrors, reached, setReached } = useRegistration();
  const navigate = useNavigate();
  const form = useForm({
    initialValues: company,
    validate: validateCompany,
    onChange: setCompany,
    initialErrors: errors,
  });
  const submit = () =>
    form.submit(findTaken, (result) => {
      if (!result.ok) return form.setFormError(messages.noConnection);
      if (result.data.length > 0) return form.setFieldErrors(getTakenErrors(result.data));
      setErrors({});
      setReached(Math.max(reached, 2));
      return navigate(addresses.registerContact);
    });
  return (
    <StepPage
      step={1}
      description="Use the details on your registration papers."
      aside={aside}
      error={form.formError}
      onSubmit={() => void submit()}
      back={
        <ButtonLink to={addresses.logIn} variant="secondary">
          Cancel
        </ButtonLink>
      }
      next={
        <Button type="submit" loading={form.loading}>
          Continue
        </Button>
      }
    >
      <div className={styles.fields}>
        <div className={styles.wide}>
          <TextField
            {...form.field('companyName')}
            label="Registered company name"
            autoComplete="organization"
          />
        </div>
        <TextField
          {...form.field('registrationNumber')}
          label="Company registration number"
          inputMode="numeric"
          autoComplete="off"
        />
        <TextField
          {...form.field('ntn')}
          label="National Tax Number (NTN)"
          placeholder="0000000-0"
          autoComplete="off"
        />
        <div className={styles.wide}>
          <TextField
            {...form.field('address')}
            label="Registered address"
            autoComplete="street-address"
          />
        </div>
        <TextField {...form.field('city')} label="City" autoComplete="address-level2" />
        <TextField
          {...form.field('companyPhone')}
          label="Company phone"
          type="tel"
          autoComplete="tel"
        />
      </div>
      <CheckboxGroup {...form.field('buys')} label="What do you buy?" options={categories} />
    </StepPage>
  );
}
