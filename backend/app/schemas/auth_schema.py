from datetime import datetime
from pydantic import AliasChoices, BaseModel, Field


class RegisterRequest(BaseModel):
    user_name: str = Field(validation_alias=AliasChoices("user_name", "user_id"))
    password: str


class LoginRequest(BaseModel):
    user_name: str = Field(validation_alias=AliasChoices("user_name", "user_id"))
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    user_name: str
    created_at: datetime

    model_config = {"from_attributes": True}
