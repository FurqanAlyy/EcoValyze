// Development only. Makes the mock API return errors that are hard to cause by hand.
import { router } from 'expo-router';
import { useState } from 'react';

import {
  getNextAgent,
  getNextAnswer,
  getNextAssessment,
  getNextOffer,
  getNextPickup,
  getNextReply,
  getNextReview,
  getNextSave,
  getNextUpdate,
  getNextUpload,
  getNextWait,
  setNextAgent,
  setNextAnswer,
  setNextAssessment,
  setNextOffer,
  setNextPickup,
  setNextReply,
  setNextReview,
  setNextSave,
  setNextUpdate,
  setNextUpload,
  setNextWait,
  type NextAgent,
  type NextAnswer,
  type NextAssessment,
  type NextOffer,
  type NextPickup,
  type NextReply,
  type NextReview,
  type NextSave,
  type NextUpdate,
  type NextUpload,
  type NextWait,
} from '@/api/mock/options';
import { FormScreen } from '@/components/FormScreen';
import { OptionSelector, type Option } from '@/components/OptionSelector';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';

const uploads: Option<NextUpload>[] = [
  { value: 'works', label: 'Works' },
  { value: 'blurry', label: 'Blurry sides' },
  { value: 'fails', label: 'Fails' },
  { value: 'replyLost', label: 'Reply is lost' },
];

const assessments: Option<NextAssessment>[] = [
  { value: 'identified', label: 'Identified' },
  { value: 'noDamage', label: 'No damage' },
  { value: 'notIdentified', label: 'Not identified' },
  { value: 'slow', label: 'Timeout' },
  { value: 'fails', label: 'Failed' },
  { value: 'noConnection', label: 'No connection' },
];

const reviews: Option<NextReview>[] = [
  { value: 'waits', label: 'Keeps waiting' },
  { value: 'asksForPhotos', label: 'Asks for new photos' },
  { value: 'noOffer', label: 'Cannot make an offer' },
  { value: 'sendsOffer', label: 'Sends an offer' },
];

const offers: Option<NextOffer>[] = [
  { value: 'works', label: 'Open' },
  { value: 'expired', label: 'Expired' },
  { value: 'expiresOnAccept', label: 'Expires on accept' },
  { value: 'noRates', label: 'Missing rates' },
  { value: 'noConnection', label: 'Offer offline' },
];

const pickups: Option<NextPickup>[] = [
  { value: 'works', label: 'Free' },
  { value: 'fullWindow', label: 'Full time window' },
  { value: 'noBankAccount', label: 'No bank account' },
  { value: 'noConnection', label: 'Pickup offline' },
];

const updates: Option<NextUpdate>[] = [
  { value: 'works', label: 'Normal' },
  { value: 'agentStarted', label: 'Agent has started' },
  { value: 'wrongPrice', label: 'Wrong revised price' },
  { value: 'noConnection', label: 'Update offline' },
];

const answers: Option<NextAnswer>[] = [
  { value: 'works', label: 'Quick answer' },
  { value: 'slow', label: 'Slow answer' },
  { value: 'noConnection', label: 'Assistant offline' },
];

const saves: Option<NextSave>[] = [
  { value: 'works', label: 'Saves' },
  { value: 'noConnection', label: 'Profile offline' },
];

const agents: Option<NextAgent>[] = [
  { value: 'works', label: 'Agent online' },
  { value: 'mapFails', label: 'Map fails' },
  { value: 'noPickups', label: 'No pickups' },
  { value: 'allCollected', label: 'All collected' },
  { value: 'noConnection', label: 'Agent offline' },
];

const replies: Option<NextReply>[] = [
  { value: 'waits', label: 'Does not answer' },
  { value: 'approves', label: 'Approves' },
  { value: 'declines', label: 'Declines' },
];

const waits: Option<NextWait>[] = [
  { value: 'full', label: '15 minutes' },
  { value: 'skip', label: 'Skip the wait' },
];

export function TestOptionsScreen() {
  const [upload, setUpload] = useState(getNextUpload);
  const [assessment, setAssessment] = useState(getNextAssessment);
  const [review, setReview] = useState(getNextReview);
  const [offer, setOffer] = useState(getNextOffer);
  const [pickup, setPickup] = useState(getNextPickup);
  const [update, setUpdate] = useState(getNextUpdate);
  const [answer, setAnswer] = useState(getNextAnswer);
  const [save, setSave] = useState(getNextSave);
  const [agent, setAgent] = useState(getNextAgent);
  const [reply, setReply] = useState(getNextReply);
  const [wait, setWait] = useState(getNextWait);
  return (
    <FormScreen header={<ScreenHeader onBack={() => router.back()} />}>
      <ScreenTitle
        title="Test options"
        description="Each choice is used once, then goes back to the first one. No AI runs here. All results are sample data."
      />
      <OptionSelector
        label="Next upload"
        options={uploads}
        columns={2}
        value={upload}
        onChange={(next) => {
          setNextUpload(next);
          setUpload(next);
        }}
      />
      <OptionSelector
        label="Next assessment"
        options={assessments}
        columns={2}
        value={assessment}
        onChange={(next) => {
          setNextAssessment(next);
          setAssessment(next);
        }}
      />
      <OptionSelector
        label="Next review"
        options={reviews}
        columns={2}
        value={review}
        onChange={(next) => {
          setNextReview(next);
          setReview(next);
        }}
      />
      <OptionSelector
        label="Next offer"
        options={offers}
        columns={2}
        value={offer}
        onChange={(next) => {
          setNextOffer(next);
          setOffer(next);
        }}
      />
      <OptionSelector
        label="Next pickup"
        options={pickups}
        columns={2}
        value={pickup}
        onChange={(next) => {
          setNextPickup(next);
          setPickup(next);
        }}
      />
      <OptionSelector
        label="Next update"
        options={updates}
        columns={2}
        value={update}
        onChange={(next) => {
          setNextUpdate(next);
          setUpdate(next);
        }}
      />
      <OptionSelector
        label="Next answer"
        options={answers}
        columns={2}
        value={answer}
        onChange={(next) => {
          setNextAnswer(next);
          setAnswer(next);
        }}
      />
      <OptionSelector
        label="Next profile change"
        options={saves}
        columns={2}
        value={save}
        onChange={(next) => {
          setNextSave(next);
          setSave(next);
        }}
      />
      <OptionSelector
        label="Next agent load"
        options={agents}
        columns={2}
        value={agent}
        onChange={(next) => {
          setNextAgent(next);
          setAgent(next);
        }}
      />
      <OptionSelector
        label="Customer reply"
        options={replies}
        columns={2}
        value={reply}
        onChange={(next) => {
          setNextReply(next);
          setReply(next);
        }}
      />
      <OptionSelector
        label="Wait before leaving"
        options={waits}
        columns={2}
        value={wait}
        onChange={(next) => {
          setNextWait(next);
          setWait(next);
        }}
      />
    </FormScreen>
  );
}
