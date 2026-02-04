
let customerOrderRunningNumbers = new Map<number, Map<string, number>>();

const locks = new Map<string, boolean>();

export const db = {
  getNextOrderRunningNumber: (customerId: number, dateString: string): number => {

    if (!customerOrderRunningNumbers.has(customerId)) {
      customerOrderRunningNumbers.set(customerId, new Map());
    }

    const customerMap = customerOrderRunningNumbers.get(customerId)!;


    if (!customerMap.has(dateString)) {
      customerMap.set(dateString, 1);
    } else {

      const currentNumber = customerMap.get(dateString)!;
      customerMap.set(dateString, currentNumber + 1);
    }

    return customerMap.get(dateString)!;
  },


  resetOrderRunningNumbers: (customerId?: number, dateString?: string): void => {
    if (customerId && dateString) {
      if (customerOrderRunningNumbers.has(customerId)) {
        customerOrderRunningNumbers.get(customerId)!.delete(dateString);
      }
    } else if (customerId) {
      customerOrderRunningNumbers.delete(customerId);
    } else {
      customerOrderRunningNumbers.clear();
    }
  }
};
