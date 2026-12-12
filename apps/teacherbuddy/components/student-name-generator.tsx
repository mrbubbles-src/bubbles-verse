'use client';

import type { FormEvent } from 'react';

import { formatStudentName } from '@/lib/students';

import { useState } from 'react';

import { cn } from '@bubbles/ui/lib/utils';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';
import { Input } from '@bubbles/ui/shadcn/input';

import { useStudentGenerator } from '@/hooks/use-student-generator';

/**
 * Renders the standalone random student name generator experience.
 * Stores names in local storage, prevents repeats, and tracks generated history.
 */
export default function StudentNameGenerator() {
  const [studentName, setStudentName] = useState('');
  const {
    students,
    remaining,
    sortedStudents,
    generatedSet: generatedNames,
    currentName,
    addStudent,
    generateStudent,
    resetGenerator,
  } = useStudentGenerator();

  const statusContent = !students.length ? (
    <span>
      Please{' '}
      <span className="text-primary">enter the names of your students</span> to
      generate a random pick.
    </span>
  ) : remaining.length === 0 ? (
    <span>
      No more names! Press <span className="text-primary">Reset Generator</span>{' '}
      to start generating again.
    </span>
  ) : (
    <span>
      Press <span className="text-primary">Generate!</span> to pick a random
      student.
    </span>
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (addStudent(studentName)) setStudentName('');
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold tracking-[0.2em] text-muted-foreground uppercase">
          Teacherbuddy
        </p>
        <h1 className="text-3xl font-semibold sm:text-4xl">
          <span className="text-primary">Random-</span>Student-Name
          <span className="text-primary">-Generator</span>
        </h1>
        <p className="text-base text-muted-foreground">
          Keep student names in local storage, then generate a random pick until
          everyone has been called.
        </p>
      </header>

      <Card className="lg:gap-6 lg:py-6 xl:gap-8 xl:py-8">
        <CardHeader className="lg:px-6 xl:px-8">
          <CardTitle className="lg:text-lg">Add Students</CardTitle>
          <CardDescription className="lg:text-base/relaxed">
            Enter each name once to store it in your browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="lg:px-6 lg:text-base/relaxed xl:px-8">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              value={studentName}
              onChange={(event) => setStudentName(event.target.value)}
              placeholder="Input a student's name"
              aria-label="Student name"
            />
            <Button type="submit" className="sm:min-w-32">
              Submit Student
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:gap-6 lg:py-6 xl:gap-8 xl:py-8">
        <CardHeader className="lg:px-6 xl:px-8">
          <CardTitle className="lg:text-lg">Generator</CardTitle>
          <CardDescription className="lg:text-base/relaxed">
            {statusContent}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 lg:gap-5 lg:px-6 lg:text-base/relaxed xl:gap-6 xl:px-8">
          <div className="flex min-h-[140px] flex-col justify-center rounded-lg border border-dashed border-border/60 bg-background/60 px-4 py-6 text-center">
            <p className="text-sm font-semibold tracking-[0.2em] text-muted-foreground uppercase lg:text-base">
              Selected Student
            </p>
            <p className="mt-3 line-clamp-2 text-2xl font-semibold sm:text-3xl lg:text-4xl">
              {currentName ? formatStudentName(currentName) : '—'}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              onClick={generateStudent}
              disabled={!remaining.length}
              className="sm:min-w-32">
              Generate!
            </Button>
            <Button
              variant="secondary"
              onClick={resetGenerator}
              disabled={!students.length}
              className="sm:min-w-32">
              Reset Generator
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:gap-6 lg:py-6 xl:gap-8 xl:py-8">
        <CardHeader className="lg:px-6 xl:px-8">
          <CardTitle className="lg:text-lg">Student List</CardTitle>
          <CardDescription className="lg:text-base/relaxed">
            Generated names are crossed out so you can keep track.
          </CardDescription>
        </CardHeader>
        <CardContent className="lg:px-6 lg:text-base/relaxed xl:px-8">
          {sortedStudents.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {sortedStudents.map((name) => {
                const isGenerated = generatedNames.has(name);
                return (
                  <li
                    key={name}
                    className={cn(
                      'rounded-md border border-border/60 px-3 py-2 text-sm/relaxed',
                      isGenerated
                        ? 'border-primary/50 text-primary line-through'
                        : 'bg-background/70',
                    )}>
                    {formatStudentName(name)}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-base text-muted-foreground">
              Your student list will appear here once you add names.
            </p>
          )}
        </CardContent>
      </Card>

      <footer className="text-sm text-muted-foreground">
        <p>
          Created by student{' '}
          <a
            className="touch-hitbox font-medium text-primary hover:text-primary/70"
            href="https://github.com/mrbubbles-src"
            target="_blank"
            rel="noreferrer">
            Manuel Fahrenholz
          </a>{' '}
          in class &quot;FBW WD D07 A&quot; of the{' '}
          <a
            className="touch-hitbox font-medium text-primary hover:text-primary/70"
            href="https://digitalcareerinstitute.org/"
            target="_blank"
            rel="noreferrer">
            Digital Career Institute
          </a>
          . Read the{' '}
          <a
            className="touch-hitbox font-medium text-primary hover:text-primary/70"
            href="https://github.com/mrbubbles-src/random-student-name-generator"
            target="_blank"
            rel="noreferrer">
            student generator documentation
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
