import React, { useState } from 'react';
import { DayView } from '../../components/DayView';
import { today } from '../../domain/dates';

export default function TodayScreen() {
  const [date, setDate] = useState(today());
  return <DayView date={date} setDate={setDate} home />;
}
