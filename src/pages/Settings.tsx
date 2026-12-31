
import {
  Cloud,
  Database,
  Image,
  Info,
  Lock,
  Server,
  Workflow,
  HardDrive,
  Globe,
  ShieldCheck,
} from "lucide-react";
import { Card, CardHeader, PageHeader } from "../components/ui";

function ConfigRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-line px-5 py-3.5 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className="break-all text-sm font-medium text-fg sm:text-right">
        {value}
      </span>
    </div>
  );
}

function ServiceCard({
  icon: Icon,
  title,
  description,
  details,
}: {
  icon: typeof Cloud;
  title: string;
  description: string;
  details: { label: string; value: string }[];
}) {
  return (
    <Card>
      <CardHeader
        icon={Icon}
        title={title}
        description={description}
      />
      <div>
        {details.map((item) => (
          <ConfigRow
            key={item.label}
            label={item.label}
            value={item.value}
          />
        ))}
      </div>
    </Card>
  );
}

export default function Settings() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="AWS infrastructure configuration and project information."
      />

      <div className="space-y-4">
        <Card>
          <CardHeader
            icon={Info}
            title="Project information"
            description="Details about the deployed serverless image processing project."
          />

          <div className="grid gap-px overflow-hidden bg-line sm:grid-cols-2">
            {[
              [
                "Project title",
                "Event-Driven Serverless Image Storage and Automated Processing Pipeline",
              ],
              ["Application", "PixelFlow dashboard"],
              ["Frontend", "React · TypeScript · Vite · Tailwind CSS"],
              ["Cloud provider", "Amazon Web Services (AWS)"],
              ["Deployment region", "Asia Pacific (Sydney) - ap-southeast-2"],
              ["Architecture", "Event-driven serverless architecture"],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface px-5 py-3.5">
                <p className="text-xs text-subtle">{label}</p>
                <p className="mt-1 text-sm text-fg">{value}</p>
              </div>
            ))}
          </div>
        </Card>

        <ServiceCard
          icon={Cloud}
          title="Amazon S3 storage"
          description="Original images and generated image variants."
          details={[
            {
              label: "AWS region",
              value: "ap-southeast-2",
            },
            {
              label: "Bucket name",
              value: "serverless-image-pipeline-4u",
            },
            {
              label: "Original images",
              value: "originals/",
            },
            {
              label: "Processed images",
              value: "processed/",
            },
            {
              label: "Thumbnails",
              value: "thumbnails/",
            },
          ]}
        />

        <ServiceCard
          icon={Server}
          title="AWS Lambda"
          description="Serverless functions responsible for upload and image processing."
          details={[
            {
              label: "Upload function",
              value: "generate-upload-url",
            },
            {
              label: "Processing function",
              value: "process-image",
            },
            {
              label: "Image processing library",
              value: "Python Pillow",
            },
            {
              label: "Maximum processed dimension",
              value: "1280 × 1280 pixels",
            },
            {
              label: "Thumbnail dimension",
              value: "300 × 300 pixels",
            },
            {
              label: "Trigger",
              value: "S3 ObjectCreated event",
            },
          ]}
        />

        <ServiceCard
          icon={Database}
          title="Amazon DynamoDB"
          description="Stores image metadata and processing status."
          details={[
            {
              label: "Table name",
              value: "ImageMetadata",
            },
            {
              label: "Partition key",
              value: "imageId (String)",
            },
            {
              label: "Billing mode",
              value: "On-demand",
            },
            {
              label: "Stored information",
              value: "Filename, S3 keys, dimensions, status and timestamps",
            },
          ]}
        />

        <ServiceCard
          icon={Globe}
          title="Amazon API Gateway"
          description="HTTP API connecting the frontend to AWS Lambda."
          details={[
            {
              label: "API name",
              value: "ImageStorageAPI",
            },
            {
              label: "API type",
              value: "HTTP API",
            },
            {
              label: "Upload endpoint",
              value: "POST /upload-url",
            },
            {
              label: "Image listing endpoint",
              value: "GET /images",
            },
            {
              label: "Stage",
              value: "$default (auto-deploy)",
            },
            {
              label: "Region",
              value: "ap-southeast-2",
            },
          ]}
        />

        <Card>
          <CardHeader
            icon={Workflow}
            title="Processing workflow"
            description="How an uploaded image moves through the system."
          />

          <div className="space-y-3 p-5">
            {[
              ["1", "Frontend requests a pre-signed URL", "API Gateway invokes the upload Lambda."],
              ["2", "Direct upload to Amazon S3", "The browser uploads the original image using the temporary URL."],
              ["3", "S3 event triggers Lambda", "The processing function receives the uploaded object event."],
              ["4", "Image processing", "Python Pillow resizes the image and generates a thumbnail."],
              ["5", "Metadata update", "Generated image keys and processing details are saved in DynamoDB."],
            ].map(([number, title, description]) => (
              <div key={number} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-raised text-sm font-semibold text-fg">
                  {number}
                </span>
                <div>
                  <p className="text-sm font-medium text-fg">{title}</p>
                  <p className="mt-0.5 text-xs text-subtle">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={ShieldCheck}
            title="Security and access"
            description="How the application handles access to cloud resources."
          />
          <div>
            <ConfigRow
              label="Image upload"
              value="Temporary pre-signed S3 URLs"
            />
            <ConfigRow
              label="Upload URL expiry"
              value="5 minutes"
            />
            <ConfigRow
              label="AWS credentials in frontend"
              value="Not exposed"
            />
            <ConfigRow
              label="Image access"
              value="Pre-signed download URLs"
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            icon={Lock}
            title="Configuration notes"
            description="Important information about the deployed project."
          />
          <div className="space-y-3 p-5">
            <div className="flex gap-3">
              <HardDrive className="mt-0.5 size-4 shrink-0 text-muted" />
              <p className="text-sm text-muted">
                Images are stored in Amazon S3, not in browser IndexedDB.
              </p>
            </div>
            <div className="flex gap-3">
              <Image className="mt-0.5 size-4 shrink-0 text-muted" />
              <p className="text-sm text-muted">
                Original images are preserved separately from processed images and thumbnails.
              </p>
            </div>
            <div className="flex gap-3">
              <Database className="mt-0.5 size-4 shrink-0 text-muted" />
              <p className="text-sm text-muted">
                DynamoDB stores metadata; the actual image files remain in S3.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
