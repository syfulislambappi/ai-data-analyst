import os
import uuid
import boto3
import io
import pandas as pd
from botocore.exceptions import NoCredentialsError, ClientError
from fastapi import UploadFile
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

DO_SPACES_KEY = os.getenv("DO_SPACES_KEY")
DO_SPACES_SECRET = os.getenv("DO_SPACES_SECRET")
DO_SPACES_ENDPOINT = os.getenv("DO_SPACES_ENDPOINT")
DO_SPACES_BUCKET = os.getenv("DO_SPACES_BUCKET")

# Initialize the boto3 client for DigitalOcean Spaces
session = boto3.session.Session()
client = session.client(
    's3',
    region_name='us-east-1',
    endpoint_url=DO_SPACES_ENDPOINT,
    aws_access_key_id=DO_SPACES_KEY,
    aws_secret_access_key=DO_SPACES_SECRET
)

async def upload_file_to_spaces(file: UploadFile, user_id: str) -> str:
    """Reads the uploaded file and pushes it to Object Storage."""
    if not all([DO_SPACES_KEY, DO_SPACES_SECRET, DO_SPACES_ENDPOINT, DO_SPACES_BUCKET]):
        raise ValueError("DigitalOcean Spaces environment variables are not fully set.")

    file_content = await file.read()
    file_extension = file.filename.split('.')[-1].lower()
    unique_filename = f"{uuid.uuid4()}.{file_extension}"
    object_name = f"{user_id}/{unique_filename}"

    try:
        client.put_object(
            Bucket=DO_SPACES_BUCKET,
            Key=object_name,
            Body=file_content,
            ACL='private', # Security is locked down!
            ContentType=file.content_type
        )
        
        endpoint_clean = DO_SPACES_ENDPOINT.replace("https://", "").replace("http://", "")
        file_url = f"https://{DO_SPACES_BUCKET}.{endpoint_clean}/{object_name}"
        
        return file_url

    except NoCredentialsError:
        raise Exception("Invalid or missing DigitalOcean Spaces credentials.")
    except ClientError as e:
        raise Exception(f"Boto3 Client Error: {e}")

def load_df_from_spaces(file_url: str) -> pd.DataFrame:
    """Securely fetches a private file from Spaces and loads it into a Pandas DataFrame."""
    endpoint_clean = DO_SPACES_ENDPOINT.replace("https://", "").replace("http://", "")
    base_url = f"https://{DO_SPACES_BUCKET}.{endpoint_clean}/"
    
    # Extract the exact object key from the URL
    object_key = file_url.replace(base_url, "")
    
    # Fetch the file securely using our authenticated client
    response = client.get_object(Bucket=DO_SPACES_BUCKET, Key=object_key)
    file_bytes = response['Body'].read()
    
    # Load into Pandas directly from memory
    if file_url.lower().endswith('.csv'):
        return pd.read_csv(io.BytesIO(file_bytes))
    else:
        return pd.read_excel(io.BytesIO(file_bytes))