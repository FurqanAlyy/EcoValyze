import { useId } from 'react';

import { addAgent } from '@/api/users';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { SelectField } from '@/components/SelectField';
import { SidePanel } from '@/components/SidePanel';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { agentAreas } from '@/types/user';
import { messages } from '@/utils/messages';
import { checkEmail, checkPhone } from '@/utils/validation';

import styles from './UsersPage.module.css';

type AddAgentPanelProps = {
  /** What the API will most likely give. */
  nextId?: string;
  onClose: () => void;
  onDone: (text: string) => void;
};

const areaOptions = agentAreas.map((area) => ({ value: area, label: area }));
const taken = {
  phone: 'Another account has this number.',
  email: 'Another account has this email.',
};

export function AddAgentPanel({ nextId, onClose, onDone }: AddAgentPanelProps) {
  const id = useId();
  const form = useForm({
    initialValues: { fullName: '', phone: '', email: '', area: '' },
    validate: (values) => ({
      fullName: values.fullName.trim() ? undefined : 'Enter the agent’s full name.',
      phone: checkPhone(values.phone),
      email: checkEmail(values.email),
      area: values.area ? undefined : 'Choose the area.',
    }),
  });
  const send = () =>
    form.submit(
      ({ area, ...values }) =>
        addAgent({ ...values, area: agentAreas.find((item) => item === area) ?? agentAreas[0] }),
      (answer) => {
        const name = form.values.fullName.trim();
        if (answer.ok) return onDone(`Invitation sent to ${name}, ${answer.data.id}.`);
        if (answer.error === 'taken') {
          return form.setFieldErrors(
            Object.fromEntries(answer.fields.map((field) => [field, taken[field]])),
          );
        }
        form.setFormError(answer.error === 'network' ? messages.noConnection : messages.tryAgain);
      },
    );
  return (
    <SidePanel
      recordId="new"
      title="Add agent"
      subtitle={nextId ? `Agent ID ${nextId}` : undefined}
      onClose={onClose}
      footer={
        <Button type="submit" form={id} loading={form.loading}>
          Send invitation
        </Button>
      }
    >
      <form
        id={id}
        noValidate
        className={styles.fields}
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <TextField {...form.field('fullName')} label="Full name" autoComplete="off" />
        <TextField
          {...form.field('phone')}
          label="Mobile"
          type="tel"
          placeholder="0301 0000000"
          autoComplete="off"
        />
        <TextField {...form.field('email')} label="Email" type="email" autoComplete="off" />
        <SelectField
          {...form.field('area')}
          label="Area"
          placeholder="Choose the area"
          options={areaOptions}
        />
        {form.formError ? <Notice tone="error">{form.formError}</Notice> : null}
      </form>
      <section>
        <h3 className={styles.title}>What happens next</h3>
        <p>
          We email a link to set a password. It works once, for 7 days. You can assign pickups once
          the agent has set it.
        </p>
      </section>
    </SidePanel>
  );
}
