import type { UniqueField } from '@/types/company';
import type { DeviceCategory } from '@/types/submission';
import {
  checkCompanyPhone,
  checkNtn,
  checkRegistrationNumber,
  checkRequired,
} from '@/utils/companyValidation';
import { messages } from '@/utils/messages';
import { checkEmail, checkFullName, checkNewPassword, checkPhone } from '@/utils/validation';

// Types, not interfaces, so that `useForm` accepts them.
export type CompanyAnswers = {
  companyName: string;
  registrationNumber: string;
  ntn: string;
  address: string;
  city: string;
  companyPhone: string;
  buys: readonly DeviceCategory[];
};
export type ContactAnswers = {
  fullName: string;
  jobTitle: string;
  email: string;
  mobile: string;
  password: string;
};
export type FieldErrors = Partial<Record<keyof CompanyAnswers | keyof ContactAnswers, string>>;

export const emptyCompany: CompanyAnswers = {
  companyName: '',
  registrationNumber: '',
  ntn: '',
  address: '',
  city: '',
  companyPhone: '',
  buys: [],
};
export const emptyContact: ContactAnswers = {
  fullName: '',
  jobTitle: '',
  email: '',
  mobile: '',
  password: '',
};

export function validateCompany(values: CompanyAnswers) {
  return {
    companyName: checkRequired(values.companyName, 'Enter the registered company name.'),
    registrationNumber: checkRegistrationNumber(values.registrationNumber),
    ntn: checkNtn(values.ntn),
    address: checkRequired(values.address, 'Enter the registered address.'),
    city: checkRequired(values.city, 'Enter the city.'),
    companyPhone: checkCompanyPhone(values.companyPhone),
    buys: values.buys.length > 0 ? undefined : 'Choose at least one.',
  };
}

export function validateContact(values: ContactAnswers) {
  return {
    fullName: checkFullName(values.fullName),
    jobTitle: checkRequired(values.jobTitle, 'Enter the role, such as Operations manager.'),
    email: checkEmail(values.email),
    mobile: checkPhone(values.mobile),
    password: checkNewPassword(values.password),
  };
}

export const takenMessages: Record<UniqueField, string> = {
  registrationNumber: 'A company with this registration number is already registered.',
  ntn: 'A company with this NTN is already registered.',
  email: messages.emailInUse,
};

export function getTakenErrors(fields: readonly UniqueField[]): Partial<Record<UniqueField, string>> {
  return Object.fromEntries(fields.map((field) => [field, takenMessages[field]]));
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some((error) => error !== undefined);
}
