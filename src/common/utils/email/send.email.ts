import nodemailer from "nodemailer";
import Mail from "nodemailer/lib/mailer";
import { BadRequestException } from "../../exceptions";
import { APPLICATION_NAME, EMAIL_APP, EMAIL_APP_PASSWORD } from "../../../config/config";


export const sendEmail = async ({
    to,
    cc,
    bcc,
    subject,
    html,
    attachments=[]
}: Mail.Options): Promise<void> => {

if (!to&&!cc&& !bcc) {
    throw new BadRequestException("Invalid recipients");
}
if (!(html as string)?.length &&! attachments?.length) {
    throw new BadRequestException("Invalid email content");
}


    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: EMAIL_APP,
            pass:EMAIL_APP_PASSWORD
        },
    });

    // Send an email using async/await

    const info = await transporter.sendMail({
        to,
        cc,
        bcc,
        subject,
        attachments,
        html,
        from: `"${APPLICATION_NAME}" <${EMAIL_APP}>`,
        
    });

    console.log("Message sent:", info.messageId);

}