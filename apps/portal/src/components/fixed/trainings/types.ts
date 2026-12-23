export type EmployeeTrainingRequirement = { document: string; submitted: boolean };

/** GET {NEXT_PUBLIC_LMS}/api/lms/v1/training/employees/:employeeId/accepted */
export type EmployeeTraining = {
  nomineeId: string;
  nomineeType: string;
  trainingId: string;
  courseTitle: string;
  courseContent: Array<{ title: string }>;
  source: string; // Internal | External
  type: string;
  location: string;
  numberOfHours: number | null;
  trainingStart: string;
  trainingEnd: string;
  deadlineForSubmission: string | null;
  trainingStatus: string;
  trainingDesignId: string | null;
  batchNumber: number | null;
  batchStart: string | null;
  batchEnd: string | null;
  requirements: Array<EmployeeTrainingRequirement>;
};

export const trainingStatusLabel: Record<string, string> = {
  'for batching': 'For Batching',
  'done batching': 'Done Batching',
  upcoming: 'Upcoming',
  'on going training': 'On Going Training',
  'requirements submission': 'Requirements Submission',
  completed: 'Completed',
};

export const trainingStatusColor: Record<string, string> = {
  'for batching': 'bg-slate-100 text-slate-700',
  'done batching': 'bg-slate-100 text-slate-700',
  upcoming: 'bg-blue-100 text-blue-700',
  'on going training': 'bg-amber-100 text-amber-700',
  'requirements submission': 'bg-orange-100 text-orange-700',
  completed: 'bg-green-100 text-green-700',
};
