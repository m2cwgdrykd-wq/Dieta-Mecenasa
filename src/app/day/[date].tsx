import React, { useState } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { DayView } from '../../components/DayView';
import { isValidISO, today, formatNumeric } from '../../domain/dates';

/** Podgląd i edycja dowolnego dnia z historii. */
export default function DayScreen() {
  const params = useLocalSearchParams<{ date: string }>();
  const [date, setDate] = useState(isValidISO(params.date ?? '') ? params.date! : today());
  return (
    <>
      <Stack.Screen options={{ title: formatNumeric(date) }} />
      <DayView date={date} setDate={setDate} />
    </>
  );
}
