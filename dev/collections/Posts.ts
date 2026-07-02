import type { CollectionConfig } from 'payload'

export const Posts: CollectionConfig<'posts'> = {
  slug: 'posts',
  admin: {
    defaultColumns: ['title', 'author'],
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      localized: true,
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
      localized: false,
      required: true,
    },
    {
      name: 'content',
      type: 'textarea',
      localized: true,
      required: true,
    },
    // --- Sample localized fields covering the flat value types the
    // --- translations plugin can edit. None are required, so documents can
    // --- be translated locale-by-locale without validation deadlocks.
    {
      name: 'sampleRichText',
      type: 'richText',
      localized: true,
    },
    {
      name: 'sampleNumber',
      type: 'number',
      localized: true,
    },
    {
      name: 'sampleEmail',
      type: 'email',
      localized: true,
    },
    {
      name: 'sampleRadio',
      type: 'radio',
      localized: true,
      options: [
        { label: 'Option one', value: 'one' },
        { label: 'Option two', value: 'two' },
        { label: 'Option three', value: 'three' },
      ],
    },
    {
      name: 'sampleSelect',
      type: 'select',
      localized: true,
      options: [
        { label: 'Red', value: 'red' },
        { label: 'Green', value: 'green' },
        { label: 'Blue', value: 'blue' },
      ],
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
        disabled: true,
        position: 'sidebar',
        readOnly: true,
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) => {
            if (siblingData._status === 'published' && !value) {
              return new Date()
            }
            return value
          },
        ],
      },
    },
  ],
}
