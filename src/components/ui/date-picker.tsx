
import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"

function formatDate(date: Date | undefined) {
    if (!date) {
        return ""
    }

    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0'); // Month is 0-indexed
    const year = date.getFullYear().toString();
    return `${day}-${month}-${year}`;
}

function isValidDate(date: Date | undefined) {
    if (!date) {
        return false
    }
    return !isNaN(date.getTime())
}

const feriados = [
    { from: new Date(2025, 11, 25), to: new Date(2025, 11, 25)},
    { from: new Date(2026, 0, 1), to: new Date(2026, 0, 1)},
    { from: new Date(2026, 3, 3), to: new Date(2026, 3, 4)},
    { from: new Date(2026, 4, 1), to: new Date(2026, 4, 1)},
    { from: new Date(2026, 4, 21), to: new Date(2026, 4, 21)},
    { from: new Date(2026, 5, 21), to: new Date(2026, 5, 21)},
    { from: new Date(2026, 5, 29), to: new Date(2026, 5, 29)},
    { from: new Date(2026, 6, 16), to: new Date(2026, 6, 16)},
    { from: new Date(2026, 7, 15), to: new Date(2026, 7, 15)},
    { from: new Date(2026, 8, 18), to: new Date(2026, 8, 19)},
    { from: new Date(2026, 9, 12), to: new Date(2026, 9, 12)},
    { from: new Date(2026, 9, 31), to: new Date(2026, 9, 31)},
    { from: new Date(2026, 10, 1), to: new Date(2026, 10, 1)},
    { from: new Date(2026, 11, 8), to: new Date(2026, 11, 8)},
    { from: new Date(2026, 11, 25), to: new Date(2026, 11, 25)},
]

export function DatePicker({ value, setValue, title, min }: { value: string, setValue: (val: string) => void, title: string, min: Date }) {
    const [open, setOpen] = React.useState(false)
    const [date, setDate] = React.useState<Date | undefined>(
        new Date()
    )
    const [month, setMonth] = React.useState<Date | undefined>(date)

    return (
        <div className="flex flex-col gap-3">
            <Label htmlFor="date" className="px-1">
                {title}
            </Label>
            <div className="relative flex gap-2">
                <Input
                    id="date"
                    value={value}
                    className="bg-background pr-10"
                    onChange={(e) => {
                        const date = new Date(e.target.value)
                        setValue(e.target.value)
                        if (isValidDate(date)) {
                            setDate(date)
                            setMonth(date)
                        }
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                            e.preventDefault()
                            setOpen(true)
                        }
                    }}
                />
                <Popover open={open} onOpenChange={setOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            id="date-picker"
                            variant="ghost"
                            className="absolute top-1/2 right-2 size-6 -translate-y-1/2"
                        >
                            <CalendarIcon className="size-3.5" />
                            <span className="sr-only">Seleccione una fecha</span>
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        className="w-auto overflow-hidden p-0"
                        align="end"
                        alignOffset={-8}
                        sideOffset={10}
                    >
                        <Calendar
                            mode="single"
                            hidden={[{ before: min }, ...feriados]}
                            selected={date}
                            captionLayout="dropdown"
                            month={month}
                            onMonthChange={setMonth}
                            onSelect={(date) => {
                                setDate(date)
                                setValue(formatDate(date))
                                setOpen(false)
                            }}
                        />
                    </PopoverContent>
                </Popover>
            </div>
        </div>
    )
}
