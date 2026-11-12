// No weights: meal weights are rough estimates, and a label shouldn't state one as fact.
export type ResupplyLabelItem = { name: string; qty: number }

export type ResupplyLabelData = {
  tripTitle: string
  stopName: string
  boxLabel: string
  fromDay: number
  toDay: number
  shipBy: string
  holdAddress: string
  items: ResupplyLabelItem[]
  kcalTotal: number
}
