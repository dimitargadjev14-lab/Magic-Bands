export abstract class HealthStore {
  abstract ready(): Promise<boolean>;
}
