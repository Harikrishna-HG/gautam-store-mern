import { useState, type FormEvent } from 'react';

interface SubmitState {
  submit: (event: FormEvent) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
  setError: (message: string | null) => void;
}

/**
 * Form submission state for auth forms: blocks double submits, and turns a
 * thrown error into a banner instead of an unhandled rejection.
 */
export const useSubmit = (action: () => Promise<void>): SubmitState => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (isSubmitting) return;

    setError(null);
    setIsSubmitting(true);
    try {
      await action();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return { submit, isSubmitting, error, setError };
};
