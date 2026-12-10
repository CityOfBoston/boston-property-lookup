import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DateProvider } from '@hooks/useDateContext';
import PdfGenerationPage from './PdfGenerationPage';

const meta = {
  title: 'Pages/PdfGenerationPage',
  component: PdfGenerationPage,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: `
          PDF Generation Page for property tax forms.
          
          ## Features
          - Two-stage flow: review and generate
          - Property details display
          - PDF viewer with print/download
          - Loading and error states
          - Responsive design
        `,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const { args } = context;
      const searchParams = new URLSearchParams(args as Record<string, string>);
      
      return (
        <MemoryRouter initialEntries={[`/form?${searchParams.toString()}`]}>
          <DateProvider>
            <Routes>
              <Route path="/form" element={<Story />} />
            </Routes>
          </DateProvider>
        </MemoryRouter>
      );
    },
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof PdfGenerationPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Jan–April filing window — form review / generate flow */
export const ApplicationAvailable: Story = {
  args: {
    parcelId: '0123456789',
    formType: 'residential',
    date: '2026-02-15',
  } as any,
};

/** Outside filing window — deadline-passed / not-available message */
export const ApplicationUnavailable: Story = {
  args: {
    parcelId: '0123456789',
    formType: 'residential',
    date: '2026-11-12',
  } as any,
};
